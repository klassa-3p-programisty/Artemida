import 'reflect-metadata';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readFile, readdir, writeFile, unlink } from 'node:fs/promises';
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import session from 'express-session';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { FilesModule } from '../dist/modules/files/files.module.js';
import { FilesService } from '../dist/modules/files/files.service.js';
import { SftpStorage } from '../dist/modules/files/sftp.storage.js';
import { PrismaService } from '../dist/prismaORM/prisma.service.js';

const python = process.env.SFTP_TEST_PYTHON;
const url = process.env.SPRINT_TEST_DATABASE_URL;
it.skipIf(!python)(
  'stages, verifies, authorizes and recovers real SFTP transfers',
  async () => {
    if (
      !url ||
      !/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/artemida_classes_test_[a-z0-9_]+$/.test(
        url,
      )
    )
      throw new Error('Use an isolated migrated loopback database');
    const child = spawn(python!, ['test/helpers/sftp_server.py'], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    const exit = once(child, 'exit');
    try {
      const line = await Promise.race([
        once(createInterface({ input: child.stdout }), 'line'),
        exit.then(() => {
          throw new Error('SFTP fixture exited');
        }),
      ]);
      const { root, port, fingerprint } = JSON.parse(line[0]) as {
        root: string;
        port: number;
        fingerprint: string;
      };
      const folder = join(root, 'jail', 'files');
      const env = {
        DATABASE_URL: url,
        SALT: '4',
        FILE_STORAGE: 'sftp',
        SFTP_HOST: '127.0.0.1',
        SFTP_PORT: String(port),
        SFTP_USER: 'fixture',
        SFTP_ROOT: '/files',
        SFTP_PRIVATE_KEY_PATH: join(root, 'identity'),
        SFTP_KEY_PASSPHRASE: '',
        SFTP_HOST_FINGERPRINT: fingerprint,
        SFTP_TIMEOUT_MS: '5000',
      };
      for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
      vi.stubEnv('SFTP_HOST_FINGERPRINT', 'SHA256:' + 'A'.repeat(43));
      await expect(
        new SftpStorage().remove(randomUUID()),
      ).rejects.toMatchObject({ status: 503 });
      vi.stubEnv('SFTP_HOST_FINGERPRINT', fingerprint);
      const ref = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          FilesModule,
        ],
      }).compile();
      const app = ref.createNestApplication();
      const db = app.get(PrismaService);
      const files = app.get(FilesService);
      app.use(
        session({
          secret: randomUUID(),
          resave: false,
          saveUninitialized: false,
        }),
      );
      app.useGlobalPipes(new ValidationPipe());
      await app.init();
      try {
        const login = async () => {
          const login = randomUUID(),
            password = randomUUID();
          const user = await db.user.create({
            data: {
              name: 'Test',
              surname: 'Storage',
              login,
              passwordHash: await bcrypt.hash(password, 4),
              status: 'ACTIVE',
              mustChangePassword: false,
            },
          });
          const agent = request.agent(app.getHttpServer());
          await agent.post('/auth/login').send({ login, password }).expect(201);
          return { agent, id: user.id };
        };
        const { agent, id } = await login();
        const foreign = await login();
        const where = { ownerId: id };
        const bytes = Buffer.alloc(131073, 65);
        const upload = () =>
          agent.post('/files').attach('files', bytes, 'essay.txt');
        await writeFile(join(root, 'disconnect'), '');
        const res = await upload().expect(201);
        const key = String(res.body[0].id);
        const path = '/files/' + key + '/download';
        expect(await readdir(folder)).toEqual([key]);
        expect(await readFile(join(folder, key))).toEqual(bytes);
        expect(
          await db.privateFile.findUniqueOrThrow({ where: { id: key } }),
        ).toMatchObject({ sftpState: 'READY', content: null });
        await foreign.agent.get(path).expect(404);
        await agent.get(path).expect(200, bytes.toString());
        await writeFile(join(folder, key), Buffer.alloc(bytes.length, 66));
        await agent.get(path).expect(503);
        await db.privateFile.updateMany({
          where,
          data: { createdAt: new Date(0) },
        });
        await writeFile(join(root, 'deny-delete'), '');
        await files.cleanup();
        await agent.get(path).expect(404);
        expect(
          await db.privateFile.count({
            where: { ...where, sftpState: 'DELETING' },
          }),
        ).toBe(1);
        await unlink(join(root, 'deny-delete'));
        await files.cleanup();
        expect(await readdir(folder)).toEqual([]);
        await writeFile(join(root, 'fail-second'), '');
        await upload()
          .attach('files', Buffer.from('second'), 'second.txt')
          .expect(503);
        expect(await db.privateFile.count({ where })).toBe(0);
        expect(await readdir(folder)).toEqual([]);
        await unlink(join(root, 'fail-second'));
        const legacy = await db.privateFile.create({
          data: {
            ownerId: id,
            content: Buffer.from('old'),
            fileSize: 3,
            fileName: 'old.txt',
            fileType: 'text/plain',
          },
        });
        await agent.get('/files/' + legacy.id + '/download').expect(200, 'old');
        const success = await upload()
          .attach('files', Buffer.from('second'), 'second.txt')
          .expect(201);
        expect(success.body).toHaveLength(2);
        const [first, second] = success.body as { id: string }[];
        await db.privateFile.update({
          where: { id: first.id },
          data: { bound: true },
        });
        await db.privateFile.updateMany({
          where,
          data: { createdAt: new Date(0) },
        });
        await files.cleanup();
        expect(await readdir(folder)).toEqual([first.id]);
        expect(
          await db.privateFile.findUnique({ where: { id: second.id } }),
        ).toBeNull();
      } finally {
        await app.close();
        await db.$disconnect();
      }
    } finally {
      child.stdin.end();
      await exit;
      vi.unstubAllEnvs();
    }
  },
  60000,
);
