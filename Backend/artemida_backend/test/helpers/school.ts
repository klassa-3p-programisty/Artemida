import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import session from 'express-session';
import request from 'supertest';
import { AppModule } from '../../dist/app.module.js';
import { PrismaService } from '../../dist/prismaORM/prisma.service.js';
import { ApiExceptionFilter } from '../../dist/common/filters/api-exception.filter.js';
import { ResponseEnvelopeInterceptor } from '../../dist/common/interceptors/response-envelope.interceptor.js';
import { seedClassesSubjects } from '../../prisma/seeds/classes-subjects.seed.mjs';
export const url = process.env.SPRINT_TEST_DATABASE_URL;
export async function school() {
  if (
    !url ||
    !/^postgresql:\/\/[^/]+@127\.0\.0\.1:\d+\/artemida_classes_test_[a-z0-9_]+$/.test(
      url,
    )
  )
    throw new Error('Use an isolated migrated loopback database');
  process.env.DATABASE_URL = url;
  process.env.ENTITY_NUMBER_ON_DASHBOARD = '5';
  process.env.SALT = '4';
  const ref = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = ref.createNestApplication();
  const db = app.get(PrismaService);
  const password = 'OnlyForSchoolTests1!';
  const fixtures = await seedClassesSubjects(db, password);
  app.use(
    session({ secret: 'test-only', resave: false, saveUninitialized: false }),
  );
  app.useGlobalPipes(new ValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.useGlobalInterceptors(
    new ResponseEnvelopeInterceptor(app.get(Reflector)),
  );
  await app.init();
  const http = app.getHttpServer();
  async function login(key: keyof typeof fixtures.users) {
    const agent = request.agent(http);
    await agent
      .post('/auth/login')
      .send({ login: fixtures.users[key].login, password })
      .expect(201);
    return agent;
  }
  const [teacher, student, other, foreign, admin] = await Promise.all([
    login('teacherA'),
    login('studentA'),
    login('teacherB'),
    login('studentB'),
    login('admin'),
  ]);
  const input = {
    classId: fixtures.classes['2TP'].id,
    subjectId: fixtures.subjects.Mathematics.id,
    title: 'Exercise',
    deadline: new Date(Date.now() + 3600000).toISOString(),
    status: 'PUBLISHED',
  };
  async function create() {
    const res = await teacher.post('/tasks').send(input).expect(201);
    return res.body.data.id as number;
  }
  return {
    app,
    db,
    fixtures,
    teacher,
    student,
    other,
    foreign,
    admin,
    input,
    create,
    guest: request(http),
    close: async () => {
      await app.close();
      await db.$disconnect();
    },
  };
}
