import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import session from 'express-session';
import request from 'supertest';
import { ClassesModule } from '../dist/modules/classes/classes.module.js';
import { SubjectsModule } from '../dist/modules/subjects/subjects.module.js';
import { TeachingAccessService } from '../dist/modules/teaching/teaching-access.service.js';
import { PrismaService } from '../dist/prismaORM/prisma.service.js';
import { ApiExceptionFilter } from '../dist/common/filters/api-exception.filter.js';
import { ResponseEnvelopeInterceptor } from '../dist/common/interceptors/response-envelope.interceptor.js';
import { proxyAwareSwaggerOptions } from '../dist/common/swagger/proxy-aware-options.js';
import { seedClassesSubjects } from '../prisma/seeds/classes-subjects.seed.mjs';
import { startCalendarProxy } from './helpers/calendar-proxy.js';

const testUrl = process.env.CLASSES_TEST_DATABASE_URL;
if (testUrl) {
  const parsed = new URL(testUrl);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    !/^\/artemida_classes_test_[a-z0-9_]+$/.test(parsed.pathname)
  ) {
    throw new Error(
      'Lookup tests require a loopback artemida_classes_test_* database',
    );
  }
}

describe.skipIf(!testUrl)('Classes and Subjects PostgreSQL API', () => {
  let app: INestApplication;
  let db: PrismaService;
  let access: TeachingAccessService;
  let fixtures: Awaited<ReturnType<typeof seedClassesSubjects>>;
  const agents: Record<string, ReturnType<typeof request.agent>> = {};
  const store = new session.MemoryStore();
  const originalUrl = process.env.DATABASE_URL;
  const originalSalt = process.env.SALT;
  const password = 'BE012IsolatedTest123!';
  type Item = { id: number; name: string };
  const items = (res: { body: { data: Item[] } }) => res.body.data;
  const ids = (res: { body: { data: Item[] } }) =>
    items(res).map((item) => item.id);
  const paths = ['/classes', '/subjects'];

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
        windowsHide: true,
      },
    );
    const ref = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ClassesModule,
        SubjectsModule,
      ],
    }).compile();
    app = ref.createNestApplication();
    db = app.get(PrismaService);
    access = app.get(TeachingAccessService);
    fixtures = await seedClassesSubjects(db, password);
    app.use(
      session({
        secret: 'be012-isolated-test-only-session-secret',
        store,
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
    SwaggerModule.setup('api', app, document, proxyAwareSwaggerOptions);
    await app.listen(0, '127.0.0.1');
    for (const [name, user] of Object.entries(fixtures.users)) {
      agents[name] = request.agent(app.getHttpServer());
      await agents[name]
        .post('/auth/login')
        .send({ login: user.login, password })
        .expect(201);
    }
  }, 60000);

  afterAll(async () => {
    if (app) await app.close();
    if (db) await db.$disconnect();
    if (originalUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalUrl;
    if (originalSalt === undefined) delete process.env.SALT;
    else process.env.SALT = originalSalt;
  });

  it('seeds idempotently and preserves existing records and context IDs', async () => {
    const snapshot = async () => ({
      users: await db.user.findMany({ orderBy: { id: 'asc' } }),
      classes: await db.schoolClass.findMany({ orderBy: { id: 'asc' } }),
      subjects: await db.subject.findMany({ orderBy: { id: 'asc' } }),
      assignments: await db.teacherAssignment.findMany({
        orderBy: { id: 'asc' },
      }),
    });
    const before = await snapshot();
    const again = await seedClassesSubjects(
      db,
      'DifferentPasswordDoesNotOverwrite123!',
    );
    expect(await snapshot()).toEqual(before);
    expect(again.assignments).toEqual(fixtures.assignments);
    expect(await db.teacherProfile.count()).toBe(3);
    expect(await db.studentProfile.count()).toBe(3);
  });

  it('supports development mode without overwriting existing fixture records', async () => {
    const originalMode = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const again = await seedClassesSubjects(
        db,
        'NewDevelopmentPasswordDoesNotOverwrite123!',
      );
      expect(again.users).toEqual(fixtures.users);
      expect(again.assignments).toEqual(fixtures.assignments);
    } finally {
      if (originalMode === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = originalMode;
    }
  });

  it('refuses non-isolated databases in test mode', async () => {
    process.env.DATABASE_URL = 'postgresql://localhost/artemida_production';
    try {
      await expect(seedClassesSubjects(db)).rejects.toThrow(
        'requires NODE_ENV=development',
      );
    } finally {
      process.env.DATABASE_URL = testUrl!;
    }
  });

  it.each(paths)('requires authentication: %s', async (path) => {
    const response = await request(app.getHttpServer()).get(path).expect(401);
    expect(response.body).toMatchObject({
      success: false,
      error: { code: 'AUTHENTICATION_ERROR', details: [] },
    });
    await request(app.getHttpServer())
      .get(path)
      .set('Cookie', 'connect.sid=invalid')
      .expect(401);
  });

  it('rejects expired server-side sessions', async () => {
    const client = request.agent(app.getHttpServer());
    await client
      .post('/auth/login')
      .send({ login: fixtures.users.studentA.login, password })
      .expect(201);
    const all = await new Promise<Record<string, session.SessionData>>(
      (resolve, reject) =>
        store.all((error, sessions) =>
          error
            ? reject(error)
            : resolve(sessions as Record<string, session.SessionData>),
        ),
    );
    for (const [id, data] of Object.entries(all)) {
      if (data.userId === fixtures.users.studentA.id) {
        data.cookie.expires = new Date(Date.now() - 60000);
        await new Promise<void>((resolve, reject) =>
          store.set(id, data, (error) => (error ? reject(error) : resolve())),
        );
      }
    }
    for (const path of paths) await client.get(path).expect(401);
    await agents.studentA
      .post('/auth/login')
      .send({ login: fixtures.users.studentA.login, password })
      .expect(201);
  });

  it.each([
    ['BLOCKED', false, 401],
    ['PENDING', false, 403],
    ['PENDING', true, 403],
    ['ACTIVE', true, 403],
  ] as const)(
    'rejects account status=%s mustChangePassword=%s',
    async (status, mustChangePassword, expected) => {
      const id = fixtures.users.unassigned.id;
      await db.user.update({
        where: { id },
        data: { status, mustChangePassword },
      });
      try {
        for (const path of paths)
          await agents.unassigned.get(path).expect(expected);
      } finally {
        await db.user.update({
          where: { id },
          data: { status: 'ACTIVE', mustChangePassword: false },
        });
        await agents.unassigned
          .post('/auth/login')
          .send({ login: fixtures.users.unassigned.login, password })
          .expect(201);
      }
    },
  );

  it('rejects deleted users and undefined TESTER permissions', async () => {
    const id = fixtures.users.unassigned.id;
    for (const data of [
      { deletedAt: new Date() },
      { role: 'TESTER' as const },
    ]) {
      await db.user.update({ where: { id }, data });
      try {
        for (const path of paths)
          await agents.unassigned
            .get(path)
            .expect('deletedAt' in data ? 401 : 403);
      } finally {
        await db.user.update({
          where: { id },
          data: { deletedAt: null, role: 'TEACHER' },
        });
      }
    }
  });

  it('returns all permitted admin records with exact DTO fields and stable ordering', async () => {
    for (const path of paths) {
      const response = await agents.admin.get(path).expect(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Operation completed successfully');
      expect(items(response)).toHaveLength(3);
      for (const item of items(response))
        expect(Object.keys(item).sort()).toEqual(['id', 'name']);
      expect(items(response).map((item) => item.name)).toEqual(
        items(response)
          .map((item) => item.name)
          .sort(),
      );
      expect((await agents.admin.get(path)).body).toEqual(response.body);
    }
  });

  it('scopes teacher classes and subjects to their actual assignments', async () => {
    const { classes: c, subjects: s } = fixtures;
    expect(ids(await agents.teacherA.get('/classes').expect(200))).toEqual([
      c['2TP'].id,
      c['3TP'].id,
    ]);
    expect(ids(await agents.teacherA.get('/subjects').expect(200))).toEqual([
      s.Mathematics.id,
      s.Programming.id,
    ]);
    expect(ids(await agents.teacherB.get('/classes').expect(200))).toEqual([
      c['2TP'].id,
      c['4TP'].id,
    ]);
    expect(ids(await agents.teacherB.get('/subjects').expect(200))).toEqual([
      s.English.id,
      s.Programming.id,
    ]);
  });

  it('prevents the Mathematics/2TP + Programming/3TP cross-product regression', async () => {
    const { classes: c, subjects: s, users } = fixtures;
    expect(
      ids(
        await agents.teacherA
          .get('/subjects')
          .query({ classId: c['2TP'].id })
          .expect(200),
      ),
    ).toEqual([s.Mathematics.id]);
    expect(
      ids(
        await agents.teacherA
          .get('/subjects')
          .query({ classId: c['3TP'].id })
          .expect(200),
      ),
    ).toEqual([s.Programming.id]);
    expect(
      ids(
        await agents.teacherB
          .get('/subjects')
          .query({ classId: c['2TP'].id })
          .expect(200),
      ),
    ).toEqual([s.Programming.id]);
    await expect(
      access.requireTeachingAssignment(
        users.teacherA.id,
        c['2TP'].id,
        s.Programming.id,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(
      await access.requireTeachingAssignment(
        users.teacherA.id,
        c['2TP'].id,
        s.Mathematics.id,
      ),
    ).toMatchObject({ classId: c['2TP'].id, subjectId: s.Mathematics.id });
    await expect(
      access.requireTeachingAssignment(
        users.admin.id,
        c['2TP'].id,
        s.Mathematics.id,
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      access.requireTeachingAssignment(
        users.studentA.id,
        c['2TP'].id,
        s.Mathematics.id,
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('deduplicates classes and subjects with multiple assignments', async () => {
    const extra = await db.teacherAssignment.create({
      data: {
        teacherId: fixtures.teachers.teacherA.id,
        classId: fixtures.classes['2TP'].id,
        subjectId: fixtures.subjects.Programming.id,
      },
    });
    try {
      for (const path of paths) {
        const values = ids(await agents.teacherA.get(path).expect(200));
        expect(values).toHaveLength(2);
        expect(new Set(values).size).toBe(2);
      }
    } finally {
      await db.teacherAssignment.delete({ where: { id: extra.id } });
    }
  });

  it('gives unassigned teachers and students without a class empty collections', async () => {
    for (const name of ['unassigned', 'noClass'])
      for (const path of paths)
        expect(items(await agents[name].get(path).expect(200))).toEqual([]);
  });

  it('limits students to current class and its subjects without private teacher data', async () => {
    const { classes: c, subjects: s } = fixtures;
    expect(ids(await agents.studentA.get('/classes').expect(200))).toEqual([
      c['2TP'].id,
    ]);
    expect(ids(await agents.studentB.get('/classes').expect(200))).toEqual([
      c['3TP'].id,
    ]);
    expect(ids(await agents.studentA.get('/subjects').expect(200))).toEqual([
      s.Mathematics.id,
      s.Programming.id,
    ]);
    expect(ids(await agents.studentB.get('/subjects').expect(200))).toEqual([
      s.Programming.id,
    ]);
    expect(
      ids(
        await agents.studentA
          .get('/subjects')
          .query({ classId: c['2TP'].id })
          .expect(200),
      ),
    ).toEqual([s.Mathematics.id, s.Programming.id]);
    for (const item of items(
      await agents.studentA.get('/subjects').expect(200),
    ))
      expect(Object.keys(item).sort()).toEqual(['id', 'name']);
  });

  it('uses identical 404 errors for nonexistent and unauthorized classes', async () => {
    for (const name of ['teacherA', 'studentA', 'noClass', 'unassigned']) {
      const forbidden = await agents[name]
        .get('/subjects')
        .query({ classId: fixtures.classes['4TP'].id })
        .expect(404);
      const missing = await agents[name]
        .get('/subjects')
        .query({ classId: 2147483647 })
        .expect(404);
      expect(forbidden.body).toEqual(missing.body);
      expect(missing.body.error).toEqual({
        code: 'HTTP_404',
        message: 'Class not found',
        details: [],
      });
    }
    await agents.studentA
      .get('/subjects')
      .query({ classId: fixtures.classes['3TP'].id })
      .expect(404);
    await agents.admin
      .get('/subjects')
      .query({ classId: 2147483647 })
      .expect(404);
  });

  it('admin class filter lists subjects of active contexts only', async () => {
    const response = await agents.admin
      .get('/subjects')
      .query({ classId: fixtures.classes['2TP'].id })
      .expect(200);
    expect(ids(response)).toEqual([
      fixtures.subjects.Mathematics.id,
      fixtures.subjects.Programming.id,
    ]);
  });

  it.each([
    '',
    '0',
    '-1',
    '1.2',
    '1e0',
    '0x1',
    'true',
    'null',
    'undefined',
    ' 1',
    '01',
    '2147483648',
    '9007199254740993',
    'abc',
  ])('rejects malformed classId=%j', async (classId) => {
    const res = await agents.admin
      .get('/subjects')
      .query({ classId })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it.each([
    '/subjects?classId=1&classId=2',
    '/subjects?classId[x]=1',
    '/subjects?teacherId=1',
    '/subjects?role=ADMIN',
    '/classes?classId=1',
  ])(
    'rejects repeated, structured and unsupported query parameters: %s',
    async (path) => {
      await agents.admin.get(path).expect(400);
    },
  );

  it.each([
    'assignment',
    'class',
    'subject',
    'teacherProfile',
    'teacherUser',
    'teacherBlocked',
  ] as const)(
    'excludes deleted or inactive authorization parent: %s',
    async (kind) => {
      const { classes: c, subjects: s, teachers: t, users } = fixtures;
      const assignment = fixtures.assignments[0];
      const set = async (removed: boolean) => {
        const deletedAt = removed ? new Date() : null;
        if (kind === 'assignment')
          await db.teacherAssignment.update({
            where: { id: assignment.id },
            data: { deletedAt },
          });
        if (kind === 'class')
          await db.schoolClass.update({
            where: { id: c['2TP'].id },
            data: { deletedAt },
          });
        if (kind === 'subject')
          await db.subject.update({
            where: { id: s.Mathematics.id },
            data: { deletedAt },
          });
        if (kind === 'teacherProfile')
          await db.teacherProfile.update({
            where: { id: t.teacherA.id },
            data: { deletedAt },
          });
        if (kind === 'teacherUser')
          await db.user.update({
            where: { id: users.teacherA.id },
            data: { deletedAt },
          });
        if (kind === 'teacherBlocked')
          await db.user.update({
            where: { id: users.teacherA.id },
            data: { status: removed ? 'BLOCKED' : 'ACTIVE' },
          });
      };
      await set(true);
      try {
        expect(
          ids(await agents.studentA.get('/subjects').expect(200)),
        ).not.toContain(s.Mathematics.id);
        await expect(
          access.requireTeachingAssignment(
            users.teacherA.id,
            c['2TP'].id,
            s.Mathematics.id,
          ),
        ).rejects.toBeDefined();
        if (kind === 'class') {
          expect(
            items(await agents.studentA.get('/classes').expect(200)),
          ).toEqual([]);
          await agents.admin
            .get('/subjects')
            .query({ classId: c['2TP'].id })
            .expect(404);
        }
        if (kind === 'subject')
          expect(
            ids(await agents.admin.get('/subjects').expect(200)),
          ).not.toContain(s.Mathematics.id);
      } finally {
        await set(false);
      }
    },
  );

  it('deleted student profile grants no access and membership changes take effect immediately', async () => {
    const userId = fixtures.users.studentA.id;
    await db.studentProfile.update({
      where: { userId },
      data: { deletedAt: new Date() },
    });
    try {
      for (const path of paths)
        expect(items(await agents.studentA.get(path).expect(200))).toEqual([]);
    } finally {
      await db.studentProfile.update({
        where: { userId },
        data: { deletedAt: null },
      });
    }
    await db.studentProfile.update({
      where: { userId },
      data: { classId: fixtures.classes['3TP'].id },
    });
    try {
      expect(ids(await agents.studentA.get('/classes').expect(200))).toEqual([
        fixtures.classes['3TP'].id,
      ]);
      await agents.studentA
        .get('/subjects')
        .query({ classId: fixtures.classes['2TP'].id })
        .expect(404);
    } finally {
      await db.studentProfile.update({
        where: { userId },
        data: { classId: fixtures.classes['2TP'].id },
      });
    }
  });

  it('preserves PostgreSQL composite uniqueness and foreign keys', async () => {
    const context = {
      teacherId: fixtures.teachers.teacherA.id,
      classId: fixtures.classes['2TP'].id,
      subjectId: fixtures.subjects.Mathematics.id,
    };
    await expect(
      db.teacherAssignment.create({ data: context }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      db.teacherAssignment.create({
        data: { ...context, classId: 2147483647 },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
    await expect(
      db.teacherAssignment.create({
        data: { ...context, subjectId: 2147483647 },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
    await expect(
      db.teacherAssignment.create({
        data: { ...context, teacherId: '00000000-0000-0000-0000-000000000000' },
      }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  it('generates cookie-authenticated OpenAPI array schemas and serves Swagger directly', async () => {
    const response = await request(app.getHttpServer())
      .get('/api-json')
      .expect(200);
    expect(response.body.servers).toEqual([
      { url: '/', description: 'Direct backend' },
    ]);
    for (const [path, dto] of [
      ['/classes', 'ClassDto'],
      ['/subjects', 'SubjectDto'],
    ]) {
      const operation = response.body.paths[path].get;
      expect(operation.security).toEqual([{ sessionCookie: [] }]);
      expect(
        operation.responses['200'].content['application/json'].schema.properties
          .data,
      ).toEqual({
        type: 'array',
        items: { $ref: `#/components/schemas/${dto}` },
      });
      for (const status of [400, 401, 403, 404, 500])
        expect(operation.responses[status]).toBeDefined();
      expect(response.body.components.schemas[dto].required.sort()).toEqual([
        'id',
        'name',
      ]);
    }
    expect(response.body.paths['/subjects'].get.parameters).toContainEqual(
      expect.objectContaining({
        name: 'classId',
        in: 'query',
        required: false,
      }),
    );
    await request(app.getHttpServer()).get('/api/').expect(200);
    await request(app.getHttpServer())
      .get('/api/swagger-ui-init.js')
      .expect(200);
  });

  it.skipIf(!process.env.CALENDAR_TEST_NGINX_BIN)(
    'routes lookups through the actual restricted Nginx config',
    async () => {
      const address = app.getHttpServer().address();
      const proxy = await startCalendarProxy(address.port);
      try {
        for (const path of ['/api/classes', '/api/subjects']) {
          expect((await proxy.request(path, { basicAuth: false })).status).toBe(
            401,
          );
          expect(JSON.parse((await proxy.request(path)).text).error.code).toBe(
            'AUTHENTICATION_ERROR',
          );
        }
        const login = await proxy.request('/api/auth/login', {
          method: 'POST',
          body: { login: fixtures.users.teacherA.login, password },
        });
        expect(login.status).toBe(201);
        const cookie = login.headers['set-cookie']!.map(
          (value) => value.split(';')[0],
        ).join('; ');
        expect(
          JSON.parse(
            (await proxy.request('/api/classes', { cookie })).text,
          ).data.map((item: Item) => item.id),
        ).toEqual([fixtures.classes['2TP'].id, fixtures.classes['3TP'].id]);
        expect(
          JSON.parse(
            (
              await proxy.request(
                `/api/subjects?classId=${fixtures.classes['2TP'].id}`,
                { cookie },
              )
            ).text,
          ).data,
        ).toEqual([
          {
            id: fixtures.subjects.Mathematics.id,
            name: fixtures.subjects.Mathematics.name,
          },
        ]);
        expect(
          (
            await proxy.request(
              `/api/subjects?classId=${fixtures.classes['4TP'].id}`,
              { cookie },
            )
          ).status,
        ).toBe(404);
        expect(
          (await proxy.request('/api/subjects?classId=abc', { cookie })).status,
        ).toBe(400);
        expect((await proxy.request('/docs/')).status).toBe(200);
        expect((await proxy.request('/docs/swagger-ui-init.js')).status).toBe(
          200,
        );
        const schema = JSON.parse((await proxy.request('/api-json')).text);
        expect(schema.paths['/subjects']).toBeDefined();
        expect(schema.servers).toEqual([
          { url: '/api', description: 'Nginx API proxy' },
        ]);
        for (const path of [
          '/api/create',
          '/api/users',
          '/api/subjects-extra',
          '/api/api/classes',
        ])
          expect((await proxy.request(path, { cookie })).status).toBe(403);
      } finally {
        await proxy.stop();
      }
    },
    30000,
  );
});
