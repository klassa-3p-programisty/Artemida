import {
  Injectable,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
  Optional,
  Inject,
} from '@nestjs/common';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import { TeachingAccessService } from '../teaching/teaching-access.service.js';
import {
  CreateTaskDto,
  UpdateTaskDto,
  TaskDto,
  TasksQueryDto,
  TaskPageDto,
} from './dto/task.dto.js';
type Db = Prisma.TransactionClient;
type Actor = { id: number; role: Role };
export const TASK_LIFECYCLE = Symbol('task lifecycle');
export interface TaskLifecycle {
  refresh(db: Db, id?: number): Promise<void>;
  enrich(db: Db, userId: number, tasks: TaskDto[]): Promise<void>;
}
const select = {
  id: true,
  title: true,
  description: true,
  deadline: true,
  status: true,
  teacherAssignment: { select: { classId: true, subjectId: true } },
  attachment: {
    where: { deletedAt: null, storageKey: { not: null } },
    select: {
      storageKey: true,
      fileName: true,
      fileType: true,
      fileSize: true,
    },
  },
} satisfies Prisma.AssignmentSelect;
function dto({
  teacherAssignment,
  attachment,
  deadline,
  ...task
}: Prisma.AssignmentGetPayload<{ select: typeof select }>): TaskDto {
  return {
    ...task,
    ...teacherAssignment,
    deadline: deadline.toISOString(),
    attachments: attachment.map(({ storageKey, ...file }) => ({
      id: storageKey!,
      ...file,
    })),
  };
}
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: TeachingAccessService,
    @Optional()
    @Inject(TASK_LIFECYCLE)
    private readonly lifecycle?: TaskLifecycle,
  ) {}
  async transaction<T>(operation: (db: Db) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: 'Serializable',
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034') continue;
          if (error.code === 'P2025') throw new NotFoundException();
          if (error.code === 'P2002')
            throw new ConflictException('Duplicate record');
        }
        throw error;
      }
    }
    throw new ConflictException('Concurrent change, retry the request');
  }
  async actor(db: Db, userId: number, role?: Role) {
    const actor = await this.access.actor(userId, db);
    if (
      (role && actor.role !== role) ||
      (actor.role !== Role.TEACHER && actor.role !== Role.STUDENT)
    )
      throw new ForbiddenException();
    return actor;
  }
  scope(actor: Actor): Prisma.AssignmentWhereInput {
    const student = actor.role === Role.STUDENT;
    return {
      deletedAt: null,
      ...(student ? { status: { in: ['PUBLISHED', 'CLOSED'] } } : {}),
      teacherAssignment: {
        AND: [
          this.access.activeAssignment(),
          student
            ? { schoolClass: this.access.classScope(actor) }
            : { teacher: { userId: actor.id } },
        ],
      },
    };
  }
  list(
    userId: number,
    { page = 1, limit = 20, classId, subjectId, status }: TasksQueryDto,
  ): Promise<TaskPageDto> {
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      await this.lifecycle?.refresh(db);
      const where = {
        AND: [
          this.scope(actor),
          { teacherAssignment: { classId, subjectId }, status },
        ],
      };
      const items = (
        await db.assignment.findMany({
          where,
          select,
          orderBy: { id: 'desc' },
          take: limit,
          skip: (page - 1) * limit,
        })
      ).map(dto);
      if (actor.role === Role.STUDENT)
        await this.lifecycle?.enrich(db, userId, items);
      return {
        items,
        total: await db.assignment.count({ where }),
        page,
        limit,
      };
    });
  }
  get(userId: number, id: number) {
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      await this.lifecycle?.refresh(db, id);
      const task = await db.assignment.findFirst({
        where: { id, AND: [this.scope(actor)] },
        select,
      });
      if (!task) throw new NotFoundException();
      const result = dto(task);
      if (actor.role === Role.STUDENT)
        await this.lifecycle?.enrich(db, userId, [result]);
      return result;
    });
  }
  private deadline(input: string) {
    const value = new Date(input);
    if (!Number.isFinite(+value) || +value <= Date.now())
      throw new BadRequestException('Deadline must be in the future');
    return value;
  }
  create(userId: number, input: CreateTaskDto) {
    return this.transaction(async (db) => {
      const { classId, subjectId, title, description, status } = input;
      const { id } = await this.access.requireTeachingAssignment(
        userId,
        classId,
        subjectId,
        db,
      );
      return dto(
        await db.assignment.create({
          data: {
            title: title.trim(),
            description,
            status,
            deadline: this.deadline(input.deadline),
            teacherAssignment: {
              connect: {
                id,
                AND: [
                  this.access.teachingAssignmentScope(
                    userId,
                    classId,
                    subjectId,
                  ),
                ],
              },
            },
          },
          select,
        }),
      );
    });
  }
  update(userId: number, id: number, input: UpdateTaskDto) {
    if (Object.values(input).every((value) => value === undefined))
      throw new BadRequestException('Empty update');
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId, Role.TEACHER);
      const where = { id, AND: [this.scope(actor)] };
      const existing = await db.assignment.findFirst({
        where,
        select: { status: true, deadline: true },
      });
      if (!existing) throw new NotFoundException();
      if (
        existing.status !== 'DRAFT' &&
        (existing.status !== 'PUBLISHED' ||
          input.status === 'DRAFT' ||
          +existing.deadline <= Date.now())
      )
        throw new ConflictException('Task cannot be edited or unpublished');
      const { title, description, status, deadline } = input;
      return dto(
        await db.assignment.update({
          where,
          data: {
            title: title?.trim(),
            description,
            status,
            deadline: this.deadline(
              deadline ?? existing.deadline.toISOString(),
            ),
          },
          select,
        }),
      );
    });
  }
  archive(userId: number, id: number) {
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId, Role.TEACHER);
      return dto(
        await db.assignment.update({
          where: { id, AND: [this.scope(actor)] },
          data: { status: 'ARCHIVED' },
          select,
        }),
      );
    });
  }
}
