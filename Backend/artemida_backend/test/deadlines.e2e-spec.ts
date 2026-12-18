import {
  requireOpen,
  studentStatus,
  DeadlinesService,
} from '../dist/modules/deadlines/deadlines.service.js';
it('compares UTC instants strictly and never reopens expired corrections', () => {
  const deadline = new Date('2030-01-01T01:00:00+01:00');
  requireOpen('PUBLISHED', deadline, new Date(+deadline - 1));
  for (const offset of [0, 1])
    expect(() =>
      requireOpen('PUBLISHED', deadline, new Date(+deadline + offset)),
    ).toThrow();
  expect(studentStatus(false, 'RETURNED', true)).toBe('CORRECTION_REQUESTED');
  expect(studentStatus(true, 'RETURNED', true)).toBe('RETURNED');
  expect(studentStatus(true, 'REVIEWED')).toBe('REVIEWED');
});
import { school, url } from './helpers/school.js';
it.skipIf(!url)(
  'closes, retains, archives and preserves tasks idempotently',
  async () => {
    const context = await school();
    try {
      const { db, app, student, create } = context;
      const id = await create(),
        path = '/tasks/' + id;
      expect(
        (await student.get(path).expect(200)).body.data.studentStatus,
      ).toBe('NOT_SUBMITTED');
      await db.$transaction(async (tx) => {
        await tx.$executeRaw`SET LOCAL TIME ZONE 'Asia/Tokyo'`;
        const instant = await app.get(DeadlinesService).check(tx, id);
        expect(Math.abs(+instant - Date.now())).toBeLessThan(5000);
      });
      await db.assignment.update({
        where: { id },
        data: { deadline: new Date(Date.now() - 10000) },
      });
      expect(
        (await student.get(path).expect(200)).body.data.studentStatus,
      ).toBe('MISSED');
      const service = app.get(DeadlinesService);
      const read = () => db.assignment.findUniqueOrThrow({ where: { id } });
      const closed = await read();
      expect(closed.status).toBe('CLOSED');
      await service.refresh(db, id);
      expect(await read()).toEqual(closed);
      await db.assignment.update({
        where: { id },
        data: { deadline: new Date('2020-08-31T12:00:00Z') },
      });
      await service.refresh(db, id);
      expect((await read()).status).toBe('ARCHIVED');
      await student.get(path).expect(404);
    } finally {
      await context.close();
    }
  },
  30000,
);
