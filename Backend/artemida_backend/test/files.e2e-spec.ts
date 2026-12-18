import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import session from 'express-session';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { FilesModule } from '../dist/modules/files/files.module.js';
import { FilesService } from '../dist/modules/files/files.service.js';
import { PostgresStorage } from '../dist/modules/files/postgres.storage.js';
import { PrismaService } from '../dist/prismaORM/prisma.service.js';
import { fileSize, files } from '../dist/modules/files/file.validation.js';
import { ConfigModule } from '@nestjs/config';
const url = process.env.SPRINT_TEST_DATABASE_URL;
it.skipIf(!url)(
  'authorizes downloads, rolls back a failed batch and expires only orphans',
  async () => {
    if (
      !url ||
      !/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/artemida_classes_test_[a-z0-9_]+$/.test(
        url,
      )
    )
      throw new Error('Use isolated loopback database');
    process.env.DATABASE_URL = url;
    process.env.SALT = '4';
    const ref = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        FilesModule,
      ],
    }).compile();
    const app = ref.createNestApplication();
    const db = app.get(PrismaService);
    app.use(
      session({
        secret: 'file-test-only',
        resave: false,
        saveUninitialized: false,
      }),
    );
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    try {
      const http = app.getHttpServer();
      const login = async () => {
        const login = randomUUID(),
          password = randomUUID();
        const user = await db.user.create({
          data: {
            name: 'File',
            surname: 'Fixture',
            login,
            passwordHash: await bcrypt.hash(password, 4),
            status: 'ACTIVE',
            mustChangePassword: false,
          },
        });
        const agent = request.agent(http);
        await agent.post('/auth/login').send({ login, password }).expect(201);
        return { agent, id: user.id };
      };
      const { agent, id } = await login();
      const foreign = await login();
      const buf = Buffer.from('Essay');
      const upload = () => agent.post('/files');
      await request(http).post('/files').expect(401);
      await upload().attach('files', buf, 'bad.exe').expect(415);
      await upload()
        .attach('files', buf, { filename: 'bad.txt', contentType: 'image/png' })
        .expect(415);
      await upload().attach('files', buf, 'bad.pdf').expect(422);
      await upload()
        .attach('files', Buffer.alloc(fileSize + 1), 'big.txt')
        .expect(413);
      const many = upload();
      for (let i = 0; i <= files; i++) many.attach('files', buf, 'essay.txt');
      await many.expect(400);
      const batch = () =>
        upload()
          .attach('files', buf, 'one.txt')
          .attach('files', buf, 'two.txt');
      const result = await batch().expect(201);
      expect(result.body).toHaveLength(2);
      const path = '/files/' + result.body[0].id + '/download';
      await foreign.agent.get(path).expect(404);
      await agent
        .get(path)
        .expect('Content-Disposition', /attachment/)
        .expect(200, 'Essay');
      const storage = app.get(PostgresStorage);
      const save = storage.save.bind(storage);
      const spy = vi
        .spyOn(storage, 'save')
        .mockImplementationOnce(save)
        .mockImplementationOnce(() => {
          throw new Error('Simulated storage failure');
        });
      await batch().expect(500);
      spy.mockRestore();
      const where = { ownerId: id };
      expect(await db.privateFile.count({ where })).toBe(2);
      await db.privateFile.updateMany({
        where,
        data: { createdAt: new Date(0) },
      });
      await app.get(FilesService).cleanup();
      expect(await db.privateFile.count({ where })).toBe(0);
    } finally {
      await app.close();
      await db.$disconnect();
    }
  },
  30000,
);
