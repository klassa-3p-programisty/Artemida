import { school, url } from './helpers/school.js';
it.skipIf(!url)(
  'enforces task scopes, validation, visibility, pagination and archival',
  async () => {
    const context = await school();
    try {
      const {
        teacher,
        student,
        guest,
        other,
        foreign,
        admin,
        fixtures,
        input,
        db,
      } = context;
      await guest.get('/tasks').expect(401);
      await admin.get('/tasks').expect(403);
      await student.post('/tasks').send(input).expect(403);
      for (const invalid of [
        { teacherId: 1 },
        { title: ' ' },
        { classId: 0 },
        { deadline: '2032-01-01' },
        { status: 'CLOSED' },
      ])
        await teacher
          .post('/tasks')
          .send({ ...input, ...invalid })
          .expect(400);
      for (const invalid of [
        { classId: 2147483647 },
        { subjectId: fixtures.subjects.Programming.id },
      ])
        await teacher
          .post('/tasks')
          .send({ ...input, ...invalid })
          .expect(404);
      const draft = await teacher
        .post('/tasks')
        .send({ ...input, status: 'DRAFT' })
        .expect(201);
      const id = Number(draft.body.data.id);
      const path = '/tasks/' + id;
      await student.get(path).expect(404);
      await other.patch(path).send({ title: 'Mine' }).expect(404);
      await teacher
        .patch(path)
        .send({ status: 'PUBLISHED', title: 'Published' })
        .expect(200);
      await teacher.patch(path).send({ deadline: null }).expect(400);
      await foreign.get(path).expect(404);
      await other.delete(path).expect(404);
      expect((await student.get(path).expect(200)).body.data.title).toBe(
        'Published',
      );
      await student.get('/tasks?limit=101').expect(400);
      const page = await student
        .get('/tasks')
        .query({
          classId: input.classId,
          subjectId: input.subjectId,
          status: 'PUBLISHED',
          limit: 1,
          page: 1,
        })
        .expect(200);
      expect(page.body.data.items).toHaveLength(1);
      await teacher.delete(path).expect(200);
      await teacher.delete(path).expect(200);
      await student.get(path).expect(404);
      expect(
        (await db.assignment.findUniqueOrThrow({ where: { id } })).status,
      ).toBe('ARCHIVED');
      for (const route of ['/dashboard', '/notifications', '/auth/me'])
        await student.get(route).expect(200);
      expect(
        JSON.stringify((await student.get('/dashboard')).body),
      ).not.toContain('"Published"');
    } finally {
      await context.close();
    }
  },
  30000,
);
