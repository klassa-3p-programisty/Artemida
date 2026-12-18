import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { TasksService } from '../tasks/tasks.service.js';
import { DeadlinesService } from '../deadlines/deadlines.service.js';
import { FilesService } from '../files/files.service.js';
import { SubmitDto, SubmissionDto, ReceiptDto } from './dto/submission.dto.js';
import { PageQueryDto } from '../tasks/dto/task.dto.js';
type Db = Prisma.TransactionClient;
type Actor = { id: number; role: Role };
@Injectable()
export class SubmissionsService {
  constructor(
    private readonly tasks: TasksService,
    private readonly deadlines: DeadlinesService,
    private readonly files: FilesService,
  ) {}
  scope(actor: Actor): Prisma.SubmissionWhereInput {
    return {
      deletedAt: null,
      assignment: this.tasks.scope(actor),
      ...(actor.role === 'STUDENT'
        ? {
            members: {
              some: {
                deletedAt: null,
                student: { deletedAt: null, userId: actor.id },
              },
            },
          }
        : {}),
    };
  }
  private async read(
    db: Db,
    actor: Actor,
    where: Prisma.SubmissionWhereInput,
    { page = 1, limit = 20 }: PageQueryDto,
  ): Promise<SubmissionDto[]> {
    const records = await db.submission.findMany({
      where: { AND: [this.scope(actor), where] },
      orderBy: { id: 'desc' },
      take: limit,
      skip: (page - 1) * limit,
      select: {
        id: true,
        assignmentId: true,
        resubmissionAllowed: true,
        versions: {
          where: { deletedAt: null },
          orderBy: { version: 'desc' },
          select: {
            id: true,
            version: true,
            status: true,
            content: true,
            submittedAt: true,
            files: {
              where: { deletedAt: null, storageKey: { not: null } },
              select: {
                storageKey: true,
                fileName: true,
                fileSize: true,
                fileType: true,
              },
            },
            grades: {
              where: {
                deletedAt: null,
                ...(actor.role === 'STUDENT'
                  ? { student: { userId: actor.id, deletedAt: null } }
                  : { teacher: { userId: actor.id, deletedAt: null } }),
              },
              select: {
                value: true,
                comment: true,
                percentage: true,
                points: true,
              },
            },
          },
        },
      },
    });
    return records.map(({ versions, ...row }) => ({
      ...row,
      versions: versions.map(({ grades, files, submittedAt, ...version }) => ({
        ...version,
        submittedAt: submittedAt.toISOString(),
        feedback: ['REVIEWED', 'RETURNED'].includes(version.status)
          ? grades
          : [],
        files: files.map(({ storageKey, ...file }) => ({
          id: storageKey!,
          ...file,
        })),
      })),
    }));
  }
  list(userId: number, assignmentId: number, query: PageQueryDto) {
    return this.tasks.transaction(async (db) => {
      const actor = await this.tasks.actor(db, userId);
      const task = await db.assignment.findFirst({
        where: { id: assignmentId, AND: [this.tasks.scope(actor)] },
        select: { id: true },
      });
      if (!task) throw new NotFoundException();
      return this.read(db, actor, { assignmentId }, query);
    });
  }
  get(userId: number, id: number) {
    return this.tasks.transaction(async (db) => {
      const actor = await this.tasks.actor(db, userId);
      const [row] = await this.read(db, actor, { id }, { limit: 1 });
      if (!row) throw new NotFoundException();
      return row;
    });
  }
  async submit(
    userId: number,
    assignmentId: number,
    input: SubmitDto,
  ): Promise<ReceiptDto> {
    const ids = input.fileIds ?? [];
    if (!input.content && !ids.length)
      throw new UnprocessableEntityException('Content or files required');
    const requestId = input.requestId.toLowerCase();
    const attempt = () =>
      this.tasks.transaction(async (db) => {
        const actor = await this.tasks.actor(db, userId, Role.STUDENT);
        const task = await db.assignment.findFirst({
          where: { id: assignmentId, AND: [this.tasks.scope(actor)] },
          select: { type: true },
        });
        if (!task) throw new NotFoundException();
        if (task.type !== 'INDIVIDUAL')
          throw new ConflictException('Group submissions unavailable');
        const student = await db.studentProfile.findFirstOrThrow({
          where: { userId, deletedAt: null },
          select: { public_id: true },
        });
        const studentId = student.public_id;
        const old = await db.submission.findFirst({
          where: { assignmentId, AND: [this.scope(actor)] },
          select: {
            id: true,
            groupId: true,
            resubmissionAllowed: true,
            versions: {
              orderBy: { version: 'desc' },
              take: 1,
              select: { version: true, status: true, deletedAt: true },
            },
          },
        });
        if (old) {
          const prior = await db.submissionVersion.findUnique({
            where: {
              submissionId_requestId: { submissionId: old.id, requestId },
            },
            select: {
              id: true,
              version: true,
              content: true,
              deletedAt: true,
              files: { select: { storageKey: true } },
            },
          });
          if (prior) {
            if (
              prior.deletedAt ||
              prior.content !== (input.content ?? null) ||
              prior.files
                .map((f) => f.storageKey)
                .sort()
                .join() !== [...ids].sort().join()
            )
              throw new ConflictException('Request ID reused');
            return {
              submissionId: old.id,
              versionId: prior.id,
              version: prior.version,
            };
          }
        }
        const submittedAt = await this.deadlines.check(db, assignmentId);
        const latest = old?.versions[0];
        if (old) {
          if (
            old.groupId !== null ||
            !old.resubmissionAllowed ||
            latest?.deletedAt ||
            latest?.status !== 'RETURNED'
          )
            throw new ConflictException('Submission already exists');
          const result = await db.submission.updateMany({
            where: {
              id: old.id,
              resubmissionAllowed: true,
              AND: [this.scope(actor)],
            },
            data: { resubmissionAllowed: false },
          });
          if (!result.count)
            throw new ConflictException('Permission already used');
        }
        const parent =
          old ??
          (await db.submission.create({
            data: {
              assignmentId,
              individualStudentId: studentId,
              members: { create: { studentId } },
            },
            select: { id: true },
          }));
        const version = (latest?.version ?? 0) + 1;
        const saved = await db.submissionVersion.create({
          data: {
            submissionId: parent.id,
            version,
            submittedAt,
            requestId,
            content: input.content,
          },
          select: { id: true },
        });
        await this.files.bindSubmission(db, userId, saved.id, ids);
        await this.deadlines.check(db, assignmentId);
        return { submissionId: parent.id, versionId: saved.id, version };
      });
    try {
      return await attempt();
    } catch (error) {
      // A concurrent insert can win the unique index before our serializable snapshot sees it.
      if (
        error instanceof ConflictException &&
        error.message === 'Duplicate record'
      )
        return attempt();
      throw error;
    }
  }
}
