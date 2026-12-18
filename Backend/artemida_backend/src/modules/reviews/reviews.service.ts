import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  Role,
  SubmissionStatus,
} from '../../generated/prisma/client.js';
import { TasksService } from '../tasks/tasks.service.js';
import { PageQueryDto } from '../tasks/dto/task.dto.js';
import { DeadlinesService } from '../deadlines/deadlines.service.js';
import { SubmissionsService } from '../submissions/submissions.service.js';
import {
  CorrectionDto,
  ReviewDto,
  QueueDto,
  ReviewReceiptDto,
} from './dto/review.dto.js';
const pending: SubmissionStatus[] = ['PENDING', 'IN_REVIEW'];
const latest = {
  where: { deletedAt: null },
  orderBy: { version: 'desc' },
  take: 1,
  select: { id: true, version: true, status: true, submittedAt: true },
} satisfies Prisma.SubmissionVersionFindManyArgs;
@Injectable()
export class ReviewsService {
  constructor(
    private readonly tasks: TasksService,
    private readonly submissions: SubmissionsService,
    private readonly deadlines: DeadlinesService,
  ) {}
  private scope(actor: {
    id: number;
    role: Role;
  }): Prisma.SubmissionWhereInput {
    return {
      AND: [
        this.submissions.scope(actor),
        {
          groupId: null,
          assignment: {
            status: { in: ['PUBLISHED', 'CLOSED'] },
            type: 'INDIVIDUAL',
          },
        },
      ],
    };
  }
  queue(
    userId: number,
    { page = 1, limit = 20 }: PageQueryDto,
  ): Promise<QueueDto> {
    return this.tasks.transaction(async (db) => {
      const actor = await this.tasks.actor(db, userId, Role.TEACHER);
      await this.deadlines.refresh(db);
      const rows = await db.submission.findMany({
        where: {
          AND: [this.scope(actor)],
          versions: { some: { deletedAt: null, status: { in: pending } } },
        },
        select: {
          id: true,
          assignmentId: true,
          assignment: { select: { title: true } },
          members: {
            where: {
              deletedAt: null,
              student: { deletedAt: null, user: { deletedAt: null } },
            },
            select: {
              student: {
                select: { user: { select: { name: true, surname: true } } },
              },
            },
          },
          versions: latest,
        },
      });
      // A pending historical version must never put reviewed work back into the queue.
      const waiting = rows
        .flatMap((row) => {
          const v = row.versions[0];
          if (!v || !pending.includes(v.status) || row.members.length !== 1)
            return [];
          const { name, surname } = row.members[0].student.user;
          return [
            {
              submissionId: row.id,
              assignmentId: row.assignmentId,
              title: row.assignment.title,
              student: name + ' ' + surname,
              versionId: v.id,
              version: v.version,
              submittedAt: v.submittedAt.toISOString(),
              status: v.status,
            },
          ];
        })
        .sort(
          (a, b) =>
            a.submittedAt.localeCompare(b.submittedAt) ||
            a.submissionId - b.submissionId,
        );
      return {
        items: waiting.slice((page - 1) * limit, page * limit),
        total: waiting.length,
        page,
        limit,
      };
    });
  }
  record(
    userId: number,
    id: number,
    input: CorrectionDto | ReviewDto,
  ): Promise<ReviewReceiptDto> {
    return this.tasks.transaction(async (db) => {
      const actor = await this.tasks.actor(db, userId, Role.TEACHER);
      const where = { id, AND: [this.scope(actor)] };
      const submission = await db.submission.findFirst({
        where,
        select: {
          assignmentId: true,
          assignment: {
            select: { teacherAssignment: { select: { teacherId: true } } },
          },
          members: {
            where: {
              deletedAt: null,
              student: { deletedAt: null, user: { deletedAt: null } },
            },
            select: { studentId: true },
          },
          versions: latest,
        },
      });
      if (!submission) throw new NotFoundException();
      const { assignmentId, members } = submission;
      const teacherId = submission.assignment.teacherAssignment.teacherId;
      const current = submission.versions[0];
      if (members.length !== 1 || !current || current.id !== input.versionId)
        throw new ConflictException('Submission version changed');
      const review = 'value' in input ? input : undefined;
      if (!review) await this.deadlines.check(db, assignmentId);
      else await this.deadlines.refresh(db, assignmentId);
      const studentId = members[0].studentId;
      const old = await db.grade.findUnique({
        where: {
          submissionVersionId_studentId: {
            submissionVersionId: current.id,
            studentId,
          },
        },
        select: {
          id: true,
          teacherId: true,
          deletedAt: true,
          value: true,
          points: true,
          percentage: true,
          comment: true,
          history: { orderBy: { id: 'desc' }, take: 1, select: { id: true } },
        },
      });
      if (old) {
        if (
          !review?.expectedHistoryId ||
          old.deletedAt ||
          old.teacherId !== teacherId ||
          current.status !== 'REVIEWED' ||
          old.history[0]?.id !== review.expectedHistoryId
        )
          throw new ConflictException('Grade changed');
      } else if (!pending.includes(current.status) || review?.expectedHistoryId)
        throw new ConflictException('Version already reviewed');
      const status = review ? 'REVIEWED' : 'RETURNED';
      await db.submission.update({
        where,
        data: { resubmissionAllowed: !review },
      });
      await db.submissionVersion.update({
        where: {
          id: current.id,
          submissionId: id,
          status: current.status,
          deletedAt: null,
        },
        data: { status },
      });
      const data = {
        value: review?.value ?? null,
        points: review?.points ?? null,
        percentage: review?.percentage ?? null,
        comment: input.comment ?? null,
      };
      const grade = old
        ? await db.grade.update({
            where: { id: old.id, teacherId, deletedAt: null },
            data,
          })
        : await db.grade.create({
            data: {
              ...data,
              teacherId,
              studentId,
              submissionVersionId: current.id,
            },
          });
      const history = await db.gradeHistory.create({
        data: {
          teacherId,
          gradeId: grade.id,
          reason: status,
          oldValue: old?.value,
          oldPoints: old?.points,
          oldPercentage: old?.percentage,
          oldComment: old?.comment,
          newValue: data.value,
          newPoints: data.points,
          newPercentage: data.percentage,
          newComment: data.comment,
        },
      });
      if (!review) await this.deadlines.check(db, assignmentId);
      return {
        versionId: current.id,
        gradeId: grade.id,
        historyId: history.id,
        status,
      };
    });
  }
}
