import { randomUUID } from 'node:crypto';
import { school, url } from './helpers/school.js';
it.skipIf(!url)(
  'binds personal files once and serializes retries and corrections',
  async () => {
    const context = await school();
    try {
      const { teacher, student, other, foreign, create, db } = context;
      const id = await create(),
        path = '/tasks/' + id + '/submissions';
      const batch = await student
        .post('/files')
        .attach('files', Buffer.from('abc'), 'abc.txt')
        .attach('files', Buffer.from('def'), 'def.txt')
        .expect(201);
      const fileIds = batch.body.data.map(
        (f: { id: string }) => f.id,
      ) as string[];
      const alien = await foreign
        .post('/files')
        .attach('files', Buffer.from('abc'), 'abc.txt')
        .expect(201);
      const input = { requestId: randomUUID(), fileIds, content: 'Essay' };
      await foreign.post(path).send(input).expect(404);
      await teacher.post(path).send(input).expect(403);
      await student.post(path).send({ requestId: randomUUID() }).expect(422);
      await student
        .post(path)
        .send({ ...input, fileIds: [...fileIds, alien.body.data[0].id] })
        .expect(404);
      expect(await db.submission.count({ where: { assignmentId: id } })).toBe(
        0,
      );
      expect(
        await db.privateFile.count({
          where: { id: { in: fileIds }, bound: true },
        }),
      ).toBe(0);
      const send = () => student.post(path).send(input).expect(201);
      const [a, b] = await Promise.all([send(), send()]);
      expect(a.body.data).toEqual(b.body.data);
      const submissionId = Number(a.body.data.submissionId);
      const detail = '/submissions/' + submissionId;
      await student
        .post(path)
        .send({ ...input, content: 'another' })
        .expect(409);
      await student
        .post(path)
        .send({ ...input, requestId: randomUUID() })
        .expect(409);
      await other.get(detail).expect(404);
      await foreign.get(detail).expect(404);
      await teacher.get(path).expect(200);
      await other.get(path).expect(404);
      await teacher.get('/files/' + fileIds[0] + '/download').expect(200);
      await foreign.get('/files/' + fileIds[0] + '/download').expect(404);
      await db.submission.update({
        where: { id: submissionId },
        data: {
          resubmissionAllowed: true,
          versions: {
            updateMany: { where: { version: 1 }, data: { status: 'RETURNED' } },
          },
        },
      });
      const correct = () =>
        student
          .post(path)
          .send({ requestId: randomUUID(), content: 'Corrected' });
      const results = await Promise.all([correct(), correct()]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      const result = await student.get(detail).expect(200);
      expect(result.body.data.resubmissionAllowed).toBe(false);
      expect(result.body.data.versions).toHaveLength(2);
      expect(result.body.data.versions[1].files).toHaveLength(2);
      await db.assignment.update({
        where: { id },
        data: { deadline: new Date(Date.now() - 10000) },
      });
      await correct().expect(409);
    } finally {
      await context.close();
    }
  },
  30000,
);
