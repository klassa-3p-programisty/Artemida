import { ConflictException, Injectable, Logger } from '@nestjs/common';
import {
  Prisma,
  AssignmentStatus,
  SubmissionStatus,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import type { TaskLifecycle } from '../tasks/tasks.service.js';
import type { TaskDto } from '../tasks/dto/task.dto.js';
type Db = Prisma.TransactionClient;
export function requireOpen(
  status: AssignmentStatus,
  deadline: Date,
  now: Date,
) {
  if (status !== 'PUBLISHED' || +deadline <= +now)
    throw new ConflictException('Submission window closed');
}
export function studentStatus(
  closed: boolean,
  status?: SubmissionStatus,
  allowed = false,
) {
  if (status === 'RETURNED')
    return !closed && allowed ? 'CORRECTION_REQUESTED' : 'RETURNED';
  return status ?? (closed ? 'MISSED' : 'NOT_SUBMITTED');
}
@Injectable()
export class DeadlinesService implements TaskLifecycle {
  private timer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService) {}
  onModuleInit() {
    const sweep = () =>
      void this.refresh(this.prisma).catch((error) =>
        Logger.error(error, 'DeadlinesService'),
      );
    sweep();
    this.timer = setInterval(sweep, 60000).unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  async refresh(db: Db, id?: number) {
    const filter = id === undefined ? Prisma.empty : Prisma.sql`AND id = ${id}`;
    await db.$executeRaw`
UPDATE "Assignment"
SET status = CASE WHEN deadline + interval '6 months' <= timezone('UTC', statement_timestamp())
  THEN 'ARCHIVED'::"AssignmentStatus" ELSE 'CLOSED'::"AssignmentStatus" END,
  "updatedAt" = timezone('UTC', statement_timestamp())
WHERE "deletedAt" IS NULL ${filter}
AND ((status = 'PUBLISHED' AND deadline <= timezone('UTC', statement_timestamp()))
 OR (status = 'CLOSED' AND deadline + interval '6 months' <= timezone('UTC', statement_timestamp())))`;
  }
  // Lock before sampling the clock. Call again after binding files, just before commit.
  async check(db: Db, id: number) {
    await db.$queryRaw`SELECT id FROM "Assignment" WHERE id = ${id} FOR UPDATE`;
    const [row] = await db.$queryRaw<
      { status: AssignmentStatus; deadline: Date; now: Date }[]
    >`SELECT status,deadline,timezone('UTC', clock_timestamp()) AS now FROM "Assignment" WHERE id=${id} AND "deletedAt" IS NULL`;
    if (!row) throw new ConflictException('Task unavailable');
    requireOpen(row.status, row.deadline, row.now);
    return row.now;
  }
  async enrich(db: Db, userId: number, tasks: TaskDto[]) {
    if (!tasks.length) return;
    const rows = await db.submission.findMany({
      where: {
        assignmentId: { in: tasks.map((t) => t.id) },
        deletedAt: null,
        members: {
          some: { deletedAt: null, student: { userId, deletedAt: null } },
        },
      },
      select: {
        assignmentId: true,
        resubmissionAllowed: true,
        versions: {
          where: { deletedAt: null },
          orderBy: { version: 'desc' },
          take: 1,
          select: { status: true },
        },
      },
    });
    const byTask = new Map(rows.map((row) => [row.assignmentId, row]));
    for (const task of tasks) {
      const row = byTask.get(task.id);
      Object.assign(task, {
        studentStatus: studentStatus(
          task.status === 'CLOSED',
          row?.versions[0]?.status,
          row?.resubmissionAllowed,
        ),
      });
    }
  }
}
