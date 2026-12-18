import { randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { DeadlinesService } from '../dist/modules/deadlines/deadlines.service.js';
import { school, url } from './helpers/school.js';
it.skipIf(!url)(
  'reviews only the latest authorized homework version and preserves its history',
  async () => {
    const context = await school();
    try {
      const { teacher, student, guest, foreign, other, db, input } = context;
      const classes = await teacher.get('/classes').expect(200);
      expect(classes.body.data).toContainEqual(
        expect.objectContaining({ id: input.classId }),
      );
      const subjects = await teacher
        .get('/subjects')
        .query({ classId: input.classId })
        .expect(200);
      expect(subjects.body.data).toContainEqual(
        expect.objectContaining({ id: input.subjectId }),
      );
      const task = await teacher.post('/tasks').send(input).expect(201);
      const id = Number(task.body.data.id),
        path = '/tasks/' + id;
      const attachment = await teacher
        .post('/files')
        .field('assignmentId', String(id))
        .attach('files', Buffer.from('Problem'), 'problem.txt')
        .expect(201);
      const uploadId = attachment.body.data[0].id;
      const download = '/files/' + uploadId + '/download';
      expect(
        (await student.get(path).expect(200)).body.data.attachments[0].id,
      ).toBe(uploadId);
      await student.get(download).expect(200, 'Problem');
      await foreign.get(download).expect(404);
      const submit = () =>
        student
          .post(path + '/submissions')
          .send({ requestId: randomUUID(), content: 'Answer' });
      const first = (await submit().expect(201)).body.data;
      const detail = '/submissions/' + first.submissionId,
        review = detail + '/review',
        correction = detail + '/correction';
      const queue = '/reviews/queue?limit=100';
      await guest.get(queue).expect(401);
      await student.get(queue).expect(403);
      const item = expect.objectContaining({
        submissionId: first.submissionId,
        versionId: first.versionId,
      });
      expect(
        (await teacher.get(queue).expect(200)).body.data.items,
      ).toContainEqual(item);
      expect(
        (await other.get(queue).expect(200)).body.data.items,
      ).not.toContainEqual(item);
      const change = { versionId: first.versionId, comment: 'Explain' };
      const initial = { ...change, value: 'G4' };
      await other.post(review).send(initial).expect(404);
      await student.post(review).send(initial).expect(403);
      await teacher.post(correction).send(change).expect(201);
      expect((await student.get(path)).body.data.studentStatus).toBe(
        'CORRECTION_REQUESTED',
      );
      const second = (await submit().expect(201)).body.data;
      await teacher.post(review).send(initial).expect(409);
      const grade = {
        versionId: second.versionId,
        value: 'G5_PLUS',
        percentage: 95,
        points: 9.5,
        comment: 'Good',
      };
      for (const invalid of [
        { value: 'G7' },
        { value: 'G6_PLUS' },
        { percentage: 101 },
        { percentage: -1 },
        { points: -1 },
        { teacherId: 1 },
      ])
        await teacher
          .post(review)
          .send({ ...grade, ...invalid })
          .expect(400);
      const gradeNow = () => teacher.post(review).send(grade);
      const results = await Promise.all([gradeNow(), gradeNow()]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      const receipt = results.find((r) => r.status === 201)!.body.data;
      const result = (await student.get(detail).expect(200)).body.data;
      expect(result.versions).toHaveLength(2);
      expect(result.versions[0].feedback[0]).toMatchObject({
        value: 'G5_PLUS',
        percentage: 95,
        points: 9.5,
        comment: 'Good',
      });
      expect(result.versions[1].feedback[0].comment).toBe('Explain');
      expect((await student.get(path)).body.data.studentStatus).toBe(
        'REVIEWED',
      );
      expect((await teacher.get(queue)).body.data.items).not.toContainEqual(
        expect.objectContaining({ submissionId: first.submissionId }),
      );
      const revision = {
        versionId: second.versionId,
        value: 'G6',
        expectedHistoryId: receipt.historyId,
      };
      await teacher.post(review).send(revision).expect(201);
      await teacher.post(review).send(revision).expect(409);
      const history = () =>
        db.gradeHistory.findMany({
          where: { gradeId: receipt.gradeId },
          orderBy: { id: 'asc' },
        });
      const entries = await history();
      expect(entries).toHaveLength(2);
      expect(entries[1]).toMatchObject({
        oldValue: 'G5_PLUS',
        newValue: 'G6',
        oldPoints: 9.5,
        oldComment: 'Good',
      });
      await db.assignment.update({
        where: { id },
        data: { deadline: new Date(Date.now() - 10000) },
      });
      await submit().expect(409);
      await teacher.delete(path).expect(200);
      expect(await history()).toEqual(entries);
      await student.get(download).expect(404);
      await student.get(detail).expect(404);
      await teacher.get(detail).expect(200);
      for (const route of ['/auth/me', '/notifications', '/dashboard'])
        await teacher.get(route).expect(200);
      expect(
        await db.submissionVersion.count({
          where: { submissionId: first.submissionId },
        }),
      ).toBe(2);
    } finally {
      await context.close();
    }
  },
  30000,
);
it.skipIf(!url)(
  'rolls back correction feedback and permissions when the deadline passes during a review',
  async () => {
    const context = await school();
    try {
      const { app, db, create, teacher, student } = context;
      const assignmentId = await create(),
        path = '/tasks/' + assignmentId + '/submissions';
      const first = (
        await student
          .post(path)
          .send({ requestId: randomUUID(), content: 'Answer' })
          .expect(201)
      ).body.data;
      const url = '/submissions/' + first.submissionId + '/correction';
      const service = app.get(DeadlinesService);
      const check = service.check.bind(service);
      const spy = vi
        .spyOn(service, 'check')
        .mockImplementationOnce(check)
        .mockRejectedValueOnce(new ConflictException('Window closed'));
      try {
        await teacher
          .post(url)
          .send({ versionId: first.versionId })
          .expect(409);
      } finally {
        spy.mockRestore();
      }
      const state = await db.submission.findUniqueOrThrow({
        where: { id: first.submissionId },
        include: { versions: { include: { grades: true } } },
      });
      expect(state.resubmissionAllowed).toBe(false);
      expect(state.versions[0]).toMatchObject({
        status: 'PENDING',
        grades: [],
      });
      await teacher.post(url).send({ versionId: first.versionId }).expect(201);
      await db.assignment.update({
        where: { id: assignmentId },
        data: { deadline: new Date(Date.now() - 10000) },
      });
      await student
        .post(path)
        .send({ requestId: randomUUID(), content: 'Late correction' })
        .expect(409);
    } finally {
      await context.close();
    }
  },
  30000,
);
