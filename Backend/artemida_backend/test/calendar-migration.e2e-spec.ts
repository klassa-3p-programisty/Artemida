import 'reflect-metadata';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';
import bcrypt from 'bcrypt';
import session from 'express-session';
import request from 'supertest';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { CalendarModule } from '../dist/modules/calendar/calendar.module.js';
import { PrismaService } from '../dist/prismaORM/prisma.service.js';
import { ApiExceptionFilter } from '../dist/common/filters/api-exception.filter.js';
import { ResponseEnvelopeInterceptor } from '../dist/common/interceptors/response-envelope.interceptor.js';

const migrationUrl = process.env.CALENDAR_MIGRATION_TEST_DATABASE_URL;
if (migrationUrl) {
  const parsed = new URL(migrationUrl);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    !parsed.pathname.startsWith('/artemida_calendar_test_')
  ) {
    throw new Error(
      'Migration tests require a loopback database named artemida_calendar_test_*',
    );
  }
  if (migrationUrl === process.env.CALENDAR_TEST_DATABASE_URL) {
    throw new Error('Migration tests require a separate fresh database');
  }
}

describe.skipIf(!migrationUrl)(
  'Calendar migration from the preceding schema',
  () => {
    let sql: InstanceType<typeof pg.Client>;
    let db: PrismaService;
    let app: INestApplication;
    const agents: ReturnType<typeof request.agent>[] = [];
    const originalDatabaseUrl = process.env.DATABASE_URL;
    const originalSalt = process.env.SALT;
    let before: pg.QueryResultRow[];
    const snapshot = (typeColumn: 'type' | 'legacyType') => `
    SELECT "id", "userId", "title", "description", "${typeColumn}"::text AS "type",
      "startsAt"::text, "endsAt"::text, "createdAt"::text, "updatedAt"::text, "deletedAt"::text
    FROM "CalendarEvent" ORDER BY "id"`;

    beforeAll(async () => {
      sql = new pg.Client({ connectionString: migrationUrl });
      await sql.connect();
      const tables = await sql.query<{ count: string }>(
        "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'",
      );
      if (Number(tables.rows[0].count) !== 0) {
        throw new Error(
          'Migration fixture database must be fresh; this suite never resets or drops data',
        );
      }
      const migration = '20261214090000_shared_calendar';
      const directory = 'prisma/migrations';
      const preceding = (await readdir(directory, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && entry.name < migration)
        .map((entry) => entry.name)
        .sort();
      expect(preceding.length).toBeGreaterThan(0);
      for (const name of preceding)
        await sql.query(
          await readFile(join(directory, name, 'migration.sql'), 'utf8'),
        );

      const passwordHash = await bcrypt.hash('LegacyMigrationTest123!', 4);
      for (const [index, role] of ['TEACHER', 'STUDENT', 'ADMIN'].entries()) {
        await sql.query(
          `INSERT INTO "User" ("id", "name", "surname", "login", "passwordHash", "role", "status", "mustChangePassword", "createdAt", "updatedAt")
        VALUES ($1, 'Legacy', 'Owner', $2, $3, $4::"Role", 'ACTIVE', false, '2026-01-01 09:00:00', '2026-01-02 09:00:00')`,
          [index + 1, `legacy_${role.toLowerCase()}`, passwordHash, role],
        );
      }
      // Both original enum values, each with a null and a non-null end timestamp.
      await sql.query(`INSERT INTO "CalendarEvent" ("id", "userId", "title", "description", "type", "startsAt", "endsAt", "createdAt", "updatedAt") VALUES
      (11, 1, 'Personal without end', NULL, 'PERSONAL', '2026-12-14 08:00:00.123', NULL, '2026-01-01 09:00:00', '2026-01-02 09:00:00'),
      (12, 2, 'School without end', 'Private until reviewed', 'SCHOOL', '2026-12-14 08:00:00.123', NULL, '2026-01-01 09:00:00', '2026-01-02 09:00:00'),
      (13, 1, 'Personal with end', 'Preserve this content', 'PERSONAL', '2026-12-14 08:00:00.123', '2026-12-14 10:00:00.456', '2026-01-01 09:00:00', '2026-01-02 09:00:00'),
      (14, 2, 'School with end', NULL, 'SCHOOL', '2026-12-14 08:00:00.123', '2026-12-14 10:00:00.456', '2026-01-01 09:00:00', '2026-01-02 09:00:00')`);
      before = (await sql.query(snapshot('type'))).rows;
      await sql.query(
        await readFile(join(directory, migration, 'migration.sql'), 'utf8'),
      );

      process.env.DATABASE_URL = migrationUrl!;
      process.env.SALT = '4';
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          CalendarModule,
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      db = app.get(PrismaService);
      app.use(
        session({
          secret: 'isolated-calendar-migration-test',
          resave: false,
          saveUninitialized: false,
        }),
      );
      app.useGlobalPipes(new ValidationPipe());
      app.useGlobalFilters(new ApiExceptionFilter());
      app.useGlobalInterceptors(
        new ResponseEnvelopeInterceptor(app.get(Reflector)),
      );
      await app.init();
      for (const role of ['teacher', 'student', 'admin']) {
        const agent = request.agent(app.getHttpServer());
        await agent
          .post('/auth/login')
          .send({
            login: `legacy_${role}`,
            password: 'LegacyMigrationTest123!',
          })
          .expect(201);
        agents.push(agent);
      }
    }, 60000);

    afterAll(async () => {
      if (db) await db.$disconnect();
      if (app) await app.close();
      if (sql) await sql.end();
      if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = originalDatabaseUrl;
      if (originalSalt === undefined) delete process.env.SALT;
      else process.env.SALT = originalSalt;
    });

    it('preserves every existing field and safely initializes shared metadata', async () => {
      expect((await sql.query(snapshot('legacyType'))).rows).toEqual(before);
      const records = await db.calendarEvent.findMany({
        orderBy: { id: 'asc' },
      });
      expect(records).toHaveLength(4);
      for (const record of records)
        expect(record).toMatchObject({
          visibility: 'LEGACY_PRIVATE',
          type: 'OTHER',
          allDay: false,
          classId: null,
        });
      expect(records.filter((record) => record.endAt === null)).toHaveLength(2);
    });

    it('excludes migrated records from shared lists and details for owners and ADMIN', async () => {
      for (const agent of agents) {
        const list = await agent
          .get('/calendar/events')
          .query({ from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:00Z' })
          .expect(200);
        expect(list.body.data).toEqual([]);
        for (const id of [11, 12, 13, 14])
          await agent.get(`/calendar/events/${id}`).expect(404);
      }
    });

    it('does not allow ADMIN to modify or delete migrated private records through shared endpoints', async () => {
      const admin = agents[2];
      for (const id of [11, 12, 13, 14]) {
        await admin
          .patch(`/calendar/events/${id}`)
          .send({ title: 'Must remain unchanged' })
          .expect(404);
        await admin.delete(`/calendar/events/${id}`).expect(404);
      }
      expect((await sql.query(snapshot('legacyType'))).rows).toEqual(before);
    });
  },
);
