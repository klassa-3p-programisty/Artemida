import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import session from 'express-session';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { startCalendarProxy } from './helpers/calendar-proxy.js';
// Test tsc output to retain the same decorator metadata and Swagger plugin as production.
import { CalendarModule } from '../dist/modules/calendar/calendar.module.js';
import { CalendarService } from '../dist/modules/calendar/calendar.service.js';
import { PrismaService } from '../dist/prismaORM/prisma.service.js';
import { Prisma } from '../dist/generated/prisma/client.js';
import { ApiExceptionFilter } from '../dist/common/filters/api-exception.filter.js';
import { ResponseEnvelopeInterceptor } from '../dist/common/interceptors/response-envelope.interceptor.js';
import type { CalendarEventDto } from '../dist/modules/calendar/dto/calendar.dto.js';

const testUrl = process.env.CALENDAR_TEST_DATABASE_URL;
if (testUrl) {
  const parsed = new URL(testUrl);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    !parsed.pathname.startsWith('/artemida_calendar_test_')
  ) {
    throw new Error(
      'Calendar tests require a loopback database named artemida_calendar_test_*',
    );
  }
}

describe.skipIf(!testUrl)(
  'Calendar API with PostgreSQL and session authentication',
  () => {
    let app: INestApplication;
    let db: PrismaService;
    let service: CalendarService;
    type Agent = ReturnType<typeof request.agent>;
    const agents: Record<string, Agent> = {};
    const users: Record<string, number> = {};
    const logins: Record<string, string> = {};
    let classA: number;
    let classB: number;
    let teacherAssignmentId: number;
    const originalDatabaseUrl = process.env.DATABASE_URL;
    const originalSalt = process.env.SALT;
    const query = { from: '2026-12-01T00:00:00Z', to: '2027-01-01T00:00:00Z' };
    const body = {
      title: 'Calendar test',
      startAt: '2026-12-15T09:00:00Z',
      endAt: '2026-12-15T10:00:00Z',
      type: 'LESSON',
      visibility: 'CLASS',
    };
    const url = '/calendar/events';

    async function event(
      data: Partial<Prisma.CalendarEventUncheckedCreateInput> = {},
    ) {
      return db.calendarEvent.create({
        data: {
          title: 'Fixture event',
          type: 'EXAM',
          visibility: 'CLASS',
          classId: classA,
          createdById: users.teacher,
          startAt: new Date(body.startAt),
          endAt: new Date(body.endAt),
          ...data,
        },
      });
    }
    const ids = (response: { body: { data: CalendarEventDto[] } }) =>
      response.body.data.map((item) => item.id);

    beforeAll(async () => {
      process.env.DATABASE_URL = testUrl!;
      process.env.SALT = '4';
      execFileSync(
        process.execPath,
        [
          'node_modules/prisma/build/index.js',
          'migrate',
          'deploy',
          '--config',
          'prisma7.config.ts',
        ],
        {
          env: { ...process.env, DATABASE_URL: testUrl },
          stdio: 'pipe',
        },
      );
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          CalendarModule,
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      db = app.get(PrismaService);
      service = app.get(CalendarService);
      app.use(
        session({
          secret: 'isolated-calendar-test-session-secret',
          resave: false,
          saveUninitialized: false,
          cookie: { httpOnly: true, sameSite: 'lax' },
        }),
      );
      app.useGlobalPipes(new ValidationPipe());
      app.useGlobalFilters(new ApiExceptionFilter());
      app.useGlobalInterceptors(
        new ResponseEnvelopeInterceptor(app.get(Reflector)),
      );
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .addCookieAuth(
            'connect.sid',
            { type: 'apiKey', in: 'cookie' },
            'sessionCookie',
          )
          .build(),
      );
      SwaggerModule.setup('api', app, document);
      await app.listen(0, '127.0.0.1');

      const run = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const passwordHash = await bcrypt.hash('CalendarTest123!', 4);
      for (const [name, role] of Object.entries({
        admin: 'ADMIN',
        teacher: 'TEACHER',
        otherTeacher: 'TEACHER',
        unassigned: 'TEACHER',
        student: 'STUDENT',
        otherStudent: 'STUDENT',
        noClass: 'STUDENT',
        tester: 'TESTER',
        pending: 'STUDENT',
        blocked: 'STUDENT',
        deleted: 'STUDENT',
        passwordChange: 'STUDENT',
      } as const)) {
        const login = `${run}_${name}`;
        logins[name] = login;
        const user = await db.user.create({
          data: {
            name,
            surname: 'Calendar',
            role,
            login,
            passwordHash,
            status: name === 'pending' ? 'PENDING' : 'ACTIVE',
            mustChangePassword: name === 'pending' || name === 'passwordChange',
          },
        });
        users[name] = user.id;
        agents[name] = request.agent(app.getHttpServer());
        await agents[name]
          .post('/auth/login')
          .send({ login, password: 'CalendarTest123!' })
          .expect(201);
      }
      await db.user.update({
        where: { id: users.blocked },
        data: { status: 'BLOCKED' },
      });
      await db.user.update({
        where: { id: users.deleted },
        data: { deletedAt: new Date() },
      });
      classA = (await db.schoolClass.create({ data: { name: `${run}_A` } })).id;
      classB = (await db.schoolClass.create({ data: { name: `${run}_B` } })).id;
      await db.studentProfile.create({
        data: { userId: users.student, classId: classA },
      });
      await db.studentProfile.create({
        data: { userId: users.otherStudent, classId: classB },
      });
      const subject = await db.subject.create({
        data: { name: `${run}_Math` },
      });
      for (const name of ['teacher', 'otherTeacher']) {
        const teacher = await db.teacherProfile.create({
          data: { userId: users[name] },
        });
        const assignment = await db.teacherAssignment.create({
          data: {
            teacherId: teacher.id,
            classId: classA,
            subjectId: subject.id,
          },
        });
        if (name === 'teacher') teacherAssignmentId = assignment.id;
      }
    }, 60000);

    afterAll(async () => {
      if (db) await db.$disconnect();
      if (app) await app.close();
      if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = originalDatabaseUrl;
      if (originalSalt === undefined) delete process.env.SALT;
      else process.env.SALT = originalSalt;
    });

    it('creates, retrieves, updates and soft deletes with standard responses', async () => {
      const created = await agents.teacher
        .post(url)
        .send({ ...body, classId: classA, title: '  Exam  ' })
        .expect(201);
      expect(created.body).toMatchObject({
        success: true,
        message: 'Operation completed successfully',
        data: {
          title: 'Exam',
          createdById: users.teacher,
          allDay: false,
          description: null,
          startAt: '2026-12-15T09:00:00.000Z',
        },
      });
      expect(Object.keys(created.body.data).sort()).toEqual(
        [
          'id',
          'title',
          'description',
          'startAt',
          'endAt',
          'allDay',
          'type',
          'visibility',
          'classId',
          'createdById',
          'createdAt',
          'updatedAt',
        ].sort(),
      );
      const id = created.body.data.id as number;
      await agents.student.get(`${url}/${id}`).expect(200);
      const updated = await agents.teacher
        .patch(`${url}/${id}`)
        .send({ title: 'Updated', description: 'Details' })
        .expect(200);
      expect(updated.body.data.title).toBe('Updated');
      await agents.teacher.delete(`${url}/${id}`).expect(204).expect('');
      expect(
        (await db.calendarEvent.findUniqueOrThrow({ where: { id } })).deletedAt,
      ).toBeInstanceOf(Date);
      await agents.admin.get(`${url}/${id}`).expect(404);
      await agents.teacher.delete(`${url}/${id}`).expect(404);
    });

    it('rejects unauthenticated calls on every endpoint', async () => {
      const client = request(app.getHttpServer());
      for (const req of [
        client.get(url).query(query),
        client.get(`${url}/1`),
        client.post(url).send(body),
        client.patch(`${url}/1`).send({}),
        client.delete(`${url}/1`),
      ]) {
        const response = await req.expect(401);
        expect(response.body.error.code).toBe('AUTHENTICATION_ERROR');
      }
    });

    it.each(['tester', 'pending', 'passwordChange', 'blocked', 'deleted'])(
      'denies restricted account %s',
      async (name) => {
        await agents[name]
          .get(url)
          .query(query)
          .expect(['blocked', 'deleted'].includes(name) ? 401 : 403);
      },
    );

    it('denies all student mutations', async () => {
      await agents.student
        .post(url)
        .send({ ...body, classId: classA })
        .expect(403);
      await agents.student
        .patch(`${url}/1`)
        .send({ title: 'Attack' })
        .expect(403);
      await agents.student.delete(`${url}/1`).expect(403);
    });

    it('allows admin school/class creation and modification of another author', async () => {
      const school = await agents.admin
        .post(url)
        .send({ ...body, visibility: 'SCHOOL' })
        .expect(201);
      await agents.noClass.get(`${url}/${school.body.data.id}`).expect(200);
      const classEvent = await agents.admin
        .post(url)
        .send({ ...body, classId: classB })
        .expect(201);
      await agents.admin
        .patch(`${url}/${classEvent.body.data.id}`)
        .send({ title: 'Admin edit' })
        .expect(200);
      const owned = await event();
      await agents.admin
        .patch(`${url}/${owned.id}`)
        .send({ visibility: 'SCHOOL', classId: null })
        .expect(200);
      await agents.admin.delete(`${url}/${owned.id}`).expect(204);
    });

    it('scopes list, detail, update and delete to active classes without leaking existence', async () => {
      const accessible = await event();
      const otherClass = await event({ classId: classB });
      const school = await event({ visibility: 'SCHOOL', classId: null });
      const legacy = await event({ visibility: 'LEGACY_PRIVATE', endAt: null });
      for (const name of ['teacher', 'student']) {
        const listed = ids(
          await agents[name].get(url).query(query).expect(200),
        );
        expect(listed).toContain(accessible.id);
        expect(listed).toContain(school.id);
        expect(listed).not.toContain(otherClass.id);
        expect(listed).not.toContain(legacy.id);
        const hidden = await agents[name]
          .get(`${url}/${otherClass.id}`)
          .expect(404);
        const absent = await agents[name].get(`${url}/2147483647`).expect(404);
        expect(hidden.body).toEqual(absent.body);
      }
      await agents.admin.get(`${url}/${legacy.id}`).expect(404);
      await agents.teacher
        .patch(`${url}/${otherClass.id}`)
        .send({ title: 'Attack' })
        .expect(404);
      await agents.teacher.delete(`${url}/${otherClass.id}`).expect(404);
      await agents.teacher
        .get(url)
        .query({ ...query, classId: classB })
        .expect(404);
      await agents.student
        .get(url)
        .query({ ...query, classId: classB })
        .expect(404);
      expect(
        ids(await agents.admin.get(url).query(query).expect(200)),
      ).toContain(otherClass.id);
    });

    it('denies teacher school creation, edits to others, and moves to inaccessible classes', async () => {
      await agents.teacher
        .post(url)
        .send({ ...body, visibility: 'SCHOOL' })
        .expect(403);
      await agents.teacher
        .post(url)
        .send({ ...body, classId: classB })
        .expect(404);
      await agents.unassigned
        .post(url)
        .send({ ...body, classId: classA })
        .expect(404);
      const other = await event({ createdById: users.otherTeacher });
      await agents.teacher
        .patch(`${url}/${other.id}`)
        .send({ title: 'Attack' })
        .expect(403);
      await agents.teacher.delete(`${url}/${other.id}`).expect(403);
      const own = await event();
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ classId: classB })
        .expect(404);
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ visibility: 'SCHOOL', classId: null })
        .expect(403);
      const school = await event({ visibility: 'SCHOOL', classId: null });
      await agents.teacher.delete(`${url}/${school.id}`).expect(403);
    });

    it('removes access immediately after class transfer or assignment/profile/class soft deletion', async () => {
      const own = await event();
      await db.studentProfile.update({
        where: { userId: users.student },
        data: { classId: classB },
      });
      await agents.student.get(`${url}/${own.id}`).expect(404);
      await db.studentProfile.update({
        where: { userId: users.student },
        data: { classId: classA, deletedAt: new Date() },
      });
      await agents.student.get(`${url}/${own.id}`).expect(404);
      await db.studentProfile.update({
        where: { userId: users.student },
        data: { deletedAt: null },
      });
      await db.teacherAssignment.update({
        where: { id: teacherAssignmentId },
        data: { deletedAt: new Date() },
      });
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ title: 'Revoked' })
        .expect(404);
      await agents.teacher.delete(`${url}/${own.id}`).expect(404);
      await db.teacherAssignment.update({
        where: { id: teacherAssignmentId },
        data: { deletedAt: null },
      });
      await db.teacherProfile.update({
        where: { userId: users.teacher },
        data: { deletedAt: new Date() },
      });
      await agents.teacher.get(`${url}/${own.id}`).expect(404);
      await db.teacherProfile.update({
        where: { userId: users.teacher },
        data: { deletedAt: null },
      });
      await db.schoolClass.update({
        where: { id: classA },
        data: { deletedAt: new Date() },
      });
      await agents.student.get(`${url}/${own.id}`).expect(404);
      await agents.teacher.get(`${url}/${own.id}`).expect(404);
      await db.schoolClass.update({
        where: { id: classA },
        data: { deletedAt: null },
      });
    });

    it.each([
      {},
      { from: query.from },
      { from: query.to, to: query.from },
      { from: query.from, to: query.from },
      { from: '2026-02-30T00:00:00Z', to: query.to },
      { from: '2026-12-01', to: query.to },
      { from: '2026-12-01T00:00:00', to: query.to },
      { from: '2026-01-01T00:00:00Z', to: '2028-01-01T00:00:00Z' },
      { ...query, type: 'PERSONAL' },
      { ...query, classId: 'abc' },
      { ...query, classId: 0 },
      { ...query, groupId: 1 },
    ])('rejects invalid/unbounded query %j', async (invalid) => {
      await agents.admin.get(url).query(invalid).expect(400);
    });

    it.each([
      { title: '' },
      { title: '   ' },
      { title: 'a'.repeat(161) },
      { description: 'a'.repeat(5001) },
      { type: 'PERSONAL' },
      { visibility: 'LEGACY_PRIVATE' },
      { startAt: '2026-02-30T10:00:00Z' },
      { endAt: body.startAt },
      { endAt: '2026-12-15T08:00:00Z' },
      { allDay: 'false' },
      { createdById: 999 },
      { role: 'ADMIN' },
      { userId: 999 },
      { classId: '1' },
      { visibility: 'SCHOOL', classId: 1 },
      { allDay: true },
    ])('rejects invalid creation %j', async (invalid) => {
      await agents.admin
        .post(url)
        .send({ ...body, classId: classA, ...invalid })
        .expect(400);
    });

    it('validates the resulting PATCH state and handles nullable/omitted values', async () => {
      const own = await event();
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ startAt: '2026-12-16T09:00:00Z' })
        .expect(400);
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ endAt: '2026-12-14T09:00:00Z' })
        .expect(400);
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ allDay: true })
        .expect(400);
      for (const field of [
        'title',
        'startAt',
        'endAt',
        'allDay',
        'type',
        'visibility',
      ]) {
        await agents.admin
          .patch(`${url}/${own.id}`)
          .send({ [field]: null })
          .expect(400);
      }
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ classId: null })
        .expect(400);
      await agents.admin
        .patch(`${url}/${own.id}`)
        .send({ visibility: 'SCHOOL' })
        .expect(400);
      const empty = await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({})
        .expect(200);
      expect(empty.body.data.startAt).toBe('2026-12-15T09:00:00.000Z');
      await agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ description: null })
        .expect(200);
      await agents.admin
        .post(url)
        .send({ ...body, classId: 2147483647 })
        .expect(404);
      await agents.admin.post(url).send({}).expect(400);
      for (const field of [
        'id',
        'createdById',
        'userId',
        'role',
        'deletedAt',
        'legacyType',
      ]) {
        await agents.teacher
          .patch(`${url}/${own.id}`)
          .send({ [field]: 999 })
          .expect(400);
      }
    });

    it('keeps concurrent partial updates from producing an invalid merged interval', async () => {
      const own = await event();
      const responses = await Promise.all([
        agents.teacher
          .patch(`${url}/${own.id}`)
          .send({ startAt: '2026-12-15T09:40:00Z' }),
        agents.teacher
          .patch(`${url}/${own.id}`)
          .send({ endAt: '2026-12-15T09:30:00Z' }),
      ]);
      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 400,
      ]);
      const result = await db.calendarEvent.findUniqueOrThrow({
        where: { id: own.id },
      });
      expect(+result.startAt).toBeLessThan(+result.endAt!);
    });

    it('rechecks class access after a real serialization conflict with concurrent revocation', async () => {
      const own = await event({ title: 'Before synchronized revocation' });
      function barrier() {
        let resolve!: () => void;
        const promise = new Promise<void>((done) => {
          resolve = done;
        });
        return { promise, resolve };
      }
      const authorized = barrier();
      const resumeMutation = barrier();
      // Test-only pause after the real service has checked both event access and
      // target class access, immediately before its actual database mutation.
      const hooks = service as unknown as {
        requireTarget(...args: unknown[]): Promise<void>;
      };
      const requireTarget = hooks.requireTarget.bind(service);
      const pause = vi
        .spyOn(hooks, 'requireTarget')
        .mockImplementation(async (...args) => {
          await requireTarget(...args);
          authorized.resolve();
          await resumeMutation.promise;
        });
      const transactions = vi.spyOn(db, '$transaction');
      const mutation = agents.teacher
        .patch(`${url}/${own.id}`)
        .send({ title: 'Must not survive the retry' })
        .then((response) => response);
      try {
        await authorized.promise;
        await db.$transaction(
          async (tx) => {
            // Both transactions are real SERIALIZABLE PostgreSQL transactions.
            // This read plus the assignment write creates a deterministic SSI
            // dependency cycle when the paused request tries to update the event.
            await tx.calendarEvent.findUniqueOrThrow({ where: { id: own.id } });
            await tx.teacherAssignment.update({
              where: { id: teacherAssignmentId },
              data: { deletedAt: new Date() },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        resumeMutation.resolve();
        const response = await mutation;
        expect(response.status).toBe(404);
        expect(response.body.error.code).toBe('HTTP_404');
        // First mutation attempt, concurrent revocation, then a fresh retry.
        expect(transactions).toHaveBeenCalledTimes(3);
        for (const call of transactions.mock.calls) {
          expect(call[1]).toMatchObject({ isolationLevel: 'Serializable' });
        }
        expect(pause).toHaveBeenCalledTimes(1); // Retry is denied before target validation.
        expect(
          (await db.calendarEvent.findUniqueOrThrow({ where: { id: own.id } }))
            .title,
        ).toBe('Before synchronized revocation');
        await agents.teacher.get(`${url}/${own.id}`).expect(404);
        await agents.teacher
          .patch(`${url}/${own.id}`)
          .send({ title: 'Still revoked' })
          .expect(404);
        await agents.teacher.delete(`${url}/${own.id}`).expect(404);
      } finally {
        resumeMutation.resolve();
        await mutation;
        pause.mockRestore();
        transactions.mockRestore();
        await db.teacherAssignment.update({
          where: { id: teacherAssignmentId },
          data: { deletedAt: null },
        });
      }
    });

    it('preserves an existing all-day interval in a title-only PATCH', async () => {
      const created = await agents.teacher
        .post(url)
        .send({
          ...body,
          classId: classA,
          allDay: true,
          startAt: '2026-12-24T00:00:00Z',
          endAt: '2026-12-27T00:00:00Z',
        })
        .expect(201);
      const response = await agents.teacher
        .patch(`${url}/${created.body.data.id}`)
        .send({ title: 'Renamed all-day event' })
        .expect(200);
      expect(response.body.data).toMatchObject({
        title: 'Renamed all-day event',
        allDay: true,
        startAt: '2026-12-24T00:00:00.000Z',
        endAt: '2026-12-27T00:00:00.000Z',
      });
    });

    it('returns an empty success array when no events overlap', async () => {
      const response = await agents.student
        .get(url)
        .query({ from: '2000-01-01T00:00:00Z', to: '2000-02-01T00:00:00Z' })
        .expect(200);
      expect(response.body).toEqual({
        success: true,
        data: [],
        message: 'Operation completed successfully',
      });
    });

    it('returns ongoing/multi-day overlaps, excludes touching boundaries and sorts deterministically', async () => {
      const ongoing = await event({
        startAt: new Date('2026-11-25T10:00:00Z'),
        endAt: new Date('2026-12-02T10:00:00Z'),
      });
      const containing = await event({
        startAt: new Date('2026-11-01T00:00:00Z'),
        endAt: new Date('2027-02-01T00:00:00Z'),
      });
      const endsAtFrom = await event({
        startAt: new Date('2026-11-25T00:00:00Z'),
        endAt: new Date(query.from),
      });
      const startsAtTo = await event({
        startAt: new Date(query.to),
        endAt: new Date('2027-01-02T00:00:00Z'),
      });
      const response = await agents.student.get(url).query(query).expect(200);
      expect(ids(response)).toEqual(
        expect.arrayContaining([ongoing.id, containing.id]),
      );
      expect(ids(response)).not.toEqual(
        expect.arrayContaining([endsAtFrom.id]),
      );
      expect(ids(response)).not.toEqual(
        expect.arrayContaining([startsAtTo.id]),
      );
      const events = response.body.data as CalendarEventDto[];
      expect(events).toEqual(
        [...events].sort(
          (a, b) => +new Date(a.startAt) - +new Date(b.startAt) || a.id - b.id,
        ),
      );
    });

    it('normalizes offsets and accepts all-day multi-day intervals with exclusive ends', async () => {
      const timed = await agents.teacher
        .post(url)
        .send({
          ...body,
          classId: classA,
          startAt: '2026-12-15T11:00:00+02:00',
        })
        .expect(201);
      expect(timed.body.data.startAt).toBe('2026-12-15T09:00:00.000Z');
      const allDay = await agents.admin
        .post(url)
        .send({
          ...body,
          visibility: 'SCHOOL',
          allDay: true,
          startAt: '2026-12-24T00:00:00Z',
          endAt: '2026-12-27T00:00:00Z',
        })
        .expect(201);
      const id = allDay.body.data.id as number;
      expect(
        ids(
          await agents.student
            .get(url)
            .query({ from: '2026-12-26T00:00:00Z', to: '2026-12-27T00:00:00Z' })
            .expect(200),
        ),
      ).toContain(id);
      expect(
        ids(
          await agents.student
            .get(url)
            .query({ from: '2026-12-27T00:00:00Z', to: '2026-12-28T00:00:00Z' })
            .expect(200),
        ),
      ).not.toContain(id);
      await agents.admin
        .patch(`${url}/${id}`)
        .send({ endAt: '2026-12-27T01:00:00Z' })
        .expect(400);
    });

    it('combines type and class filters', async () => {
      const selected = await event({ type: 'HOLIDAY' });
      await event({ type: 'HOLIDAY', visibility: 'SCHOOL', classId: null });
      const response = await agents.student
        .get(url)
        .query({ ...query, type: 'HOLIDAY', classId: classA })
        .expect(200);
      expect(ids(response)).toContain(selected.id);
      expect(
        (response.body.data as CalendarEventDto[]).every(
          (item) => item.type === 'HOLIDAY' && item.classId === classA,
        ),
      ).toBe(true);
    });

    it('returns 400 for malformed IDs and 404 for nonexistent IDs', async () => {
      for (const id of ['abc', '0', '-1', '2147483648'])
        await agents.admin.get(`${url}/${id}`).expect(400);
      for (const req of [
        agents.admin.get(`${url}/2147483647`),
        agents.admin.patch(`${url}/2147483647`).send({ title: 'Missing' }),
        agents.admin.delete(`${url}/2147483647`),
      ])
        await req.expect(404);
    });

    it('enforces interval/visibility/all-day constraints in PostgreSQL', async () => {
      await expect(
        event({ startAt: new Date(body.endAt), endAt: new Date(body.startAt) }),
      ).rejects.toThrow();
      await expect(
        event({ visibility: 'SCHOOL', classId: classA }),
      ).rejects.toThrow();
      await expect(event({ allDay: true })).rejects.toThrow();
      await expect(event({ endAt: null })).rejects.toThrow();
    });

    it('retries serializable conflicts and returns a safe 409 after exhaustion', async () => {
      const conflict = new Prisma.PrismaClientKnownRequestError(
        'test conflict',
        { code: 'P2034', clientVersion: 'test' },
      );
      const transaction = vi.spyOn(db, '$transaction');
      transaction.mockRejectedValueOnce(conflict);
      await expect(service.list(users.admin, query)).resolves.toBeInstanceOf(
        Array,
      );
      transaction
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict);
      await expect(service.list(users.admin, query)).rejects.toMatchObject({
        status: 409,
      });
      transaction.mockRestore();
    });

    it('documents all endpoints, session cookies, DTOs, filters and response envelopes', () => {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .addCookieAuth(
            'connect.sid',
            { type: 'apiKey', in: 'cookie' },
            'sessionCookie',
          )
          .build(),
      );
      const list = document.paths[url].get!;
      expect(
        list.parameters?.map(
          (parameter) => 'name' in parameter && parameter.name,
        ),
      ).toEqual(expect.arrayContaining(['from', 'to', 'type', 'classId']));
      expect(list.security).toContainEqual({ sessionCookie: [] });
      for (const method of ['get', 'patch', 'delete'] as const)
        expect(document.paths[`${url}/{id}`][method]).toBeDefined();
      expect(document.paths[url].post?.responses['201']).toBeDefined();
      expect(
        document.paths[`${url}/{id}`].delete?.responses['204'],
      ).toBeDefined();
      expect(document.components?.schemas?.CalendarEventType).toMatchObject({
        enum: ['LESSON', 'EXAM', 'ASSIGNMENT', 'MEETING', 'HOLIDAY', 'OTHER'],
      });
      expect(
        document.components?.schemas?.CalendarEventVisibility,
      ).toMatchObject({ enum: ['SCHOOL', 'CLASS'] });
      expect(JSON.stringify(document.paths[url])).not.toContain(
        'LEGACY_PRIVATE',
      );
    });

    it('advertises the allDay default only in the creation schema', () => {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
      );
      const create = document.components?.schemas?.CreateCalendarEventDto;
      const update = document.components?.schemas?.UpdateCalendarEventDto;
      if (
        !create ||
        !('properties' in create) ||
        !update ||
        !('properties' in update)
      )
        throw new Error('Missing calendar schemas');
      expect(create.properties?.allDay).toHaveProperty('default', false);
      expect(update.properties?.allDay).toMatchObject({ type: 'boolean' });
      expect(update.properties?.allDay).not.toHaveProperty('default');
      expect(update.required ?? []).not.toContain('allDay');
    });

    describe.skipIf(!process.env.CALENDAR_TEST_NGINX_BIN)(
      'isolated Nginx HTTPS routing',
      () => {
        let proxy: Awaited<ReturnType<typeof startCalendarProxy>>;
        let cookie: string;

        beforeAll(async () => {
          const address = app.getHttpServer().address() as { port: number };
          proxy = await startCalendarProxy(address.port);
          const login = await proxy.request('/api/auth/login', {
            method: 'POST',
            body: { login: logins.teacher, password: 'CalendarTest123!' },
          });
          expect(login.status).toBe(201);
          cookie = (login.headers['set-cookie'] ?? [])
            .map((value) => value.split(';')[0])
            .join('; ');
          expect(cookie).toContain('connect.sid=');
        }, 30000);

        afterAll(async () => {
          if (proxy) await proxy.stop();
        });

        it('rewrites /api/calendar/events to the authenticated backend endpoint', async () => {
          const own = await event({ title: 'Proxy transport fixture' });
          const response = await proxy.request(
            `/api/calendar/events?${new URLSearchParams(query)}`,
            { cookie },
          );
          expect(response.status).toBe(200);
          expect(JSON.parse(response.text)).toMatchObject({ success: true });
          expect(ids({ body: JSON.parse(response.text) })).toContain(own.id);
        });

        it('serves the documented direct/proxied Swagger and OpenAPI URLs', async () => {
          await request(app.getHttpServer())
            .get('/api')
            .expect(200)
            .expect(/Swagger UI/);
          const directSchema = await request(app.getHttpServer())
            .get('/api-json')
            .expect(200);
          const ui = await proxy.request('/docs/');
          expect(ui.status).toBe(200);
          expect(ui.text).toContain('Swagger UI');
          const redirect = await proxy.request('/docs');
          expect(redirect.status).toBe(302);
          expect(redirect.headers.location).toMatch(/\/docs\/$/);
          expect((await proxy.request('/docs/swagger-ui.css')).status).toBe(
            200,
          );
          const schema = await proxy.request('/api-json');
          expect(schema.status).toBe(200);
          expect(JSON.parse(schema.text)).toEqual(directSchema.body);
        });

        it('retains the Basic Auth gate, backend session checks and restricted route boundaries', async () => {
          const calendarPath = `/api/calendar/events?${new URLSearchParams(query)}`;
          const gate = await proxy.request(calendarPath, {
            basicAuth: false,
            cookie,
          });
          expect(gate.status).toBe(401);
          expect(gate.headers['www-authenticate']).toMatch(/^Basic /);
          const sessionRequired = await proxy.request(calendarPath);
          expect(sessionRequired.status).toBe(401);
          expect(JSON.parse(sessionRequired.text).error.code).toBe(
            'AUTHENTICATION_ERROR',
          );
          expect(sessionRequired.headers['www-authenticate']).toBeUndefined();
          for (const path of [
            '/api',
            '/api/',
            '/api/create',
            '/api/admin',
            '/api/calendarish/events',
            '/api/api',
          ]) {
            expect((await proxy.request(path, { cookie })).status).toBe(403);
          }
        });
      },
    );
  },
);
