import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import { PostgresStorage, metadata } from './postgres.storage.js';
import { ttl, files, validateFile, type Upload } from './file.validation.js';
type Db = Prisma.TransactionClient;
type Actor = { id: number; role: Role };
@Injectable()
export class FilesService {
  private timer?: NodeJS.Timeout;
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PostgresStorage,
  ) {}
  onModuleInit() {
    this.timer = setInterval(
      () =>
        void this.cleanup().catch((error) =>
          Logger.error(error, 'FilesService'),
        ),
      3600000,
    ).unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }
  cleanup() {
    return this.prisma.privateFile.deleteMany({
      where: { bound: false, createdAt: { lte: new Date(Date.now() - ttl) } },
    });
  }
  private async actor(db: Db, id: number) {
    const user = await db.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, role: true, status: true, mustChangePassword: true },
    });
    if (!user || user.status === 'BLOCKED') throw new UnauthorizedException();
    if (
      user.status !== 'ACTIVE' ||
      user.mustChangePassword ||
      !['STUDENT', 'TEACHER'].includes(user.role)
    )
      throw new ForbiddenException();
    return user;
  }
  private scope(user: Actor): Prisma.AssignmentWhereInput {
    const student = user.role === 'STUDENT';
    return {
      deletedAt: null,
      ...(student ? { status: { in: ['PUBLISHED', 'CLOSED'] } } : {}),
      teacherAssignment: {
        deletedAt: null,
        subject: { deletedAt: null },
        teacher: {
          deletedAt: null,
          ...(!student ? { userId: user.id } : {}),
          user: {
            deletedAt: null,
            status: 'ACTIVE',
            role: 'TEACHER',
            mustChangePassword: false,
          },
        },
        schoolClass: {
          deletedAt: null,
          ...(student
            ? { students: { some: { userId: user.id, deletedAt: null } } }
            : {}),
        },
      },
    };
  }
  async upload(userId: number, batch: Upload[], assignmentId?: number) {
    if (!batch?.length) throw new BadRequestException('Files required');
    const validated = await Promise.all(batch.map(validateFile));
    return this.prisma.$transaction(async (db) => {
      const actor = await this.actor(db, userId);
      if (assignmentId !== undefined) {
        if (actor.role !== 'TEACHER') throw new ForbiddenException();
        const task = await db.assignment.findFirst({
          where: {
            id: assignmentId,
            AND: [this.scope(actor)],
            status: { in: ['DRAFT', 'PUBLISHED'] },
            deadline: { gt: new Date() },
          },
          select: { id: true },
        });
        if (!task) throw new NotFoundException();
      }
      const result = [];
      for (const data of validated) {
        const file = await this.storage.save(db, {
          ...data,
          ownerId: userId,
          bound: assignmentId !== undefined,
        });
        if (assignmentId !== undefined) {
          const { id, ...fields } = file;
          await db.assignmentAttachment.create({
            data: {
              ...fields,
              assignmentId,
              storageKey: id,
              fileUrl: '/api/files/' + id + '/download',
            },
          });
        }
        result.push(file);
      }
      return result;
    });
  }
  async bindSubmission(
    db: Db,
    userId: number,
    submissionVersionId: number,
    ids: string[],
  ) {
    if (ids.length > files) throw new BadRequestException('Too many files');
    for (const id of [...ids].sort()) {
      const claimed = await db.privateFile.updateMany({
        where: {
          id,
          ownerId: userId,
          bound: false,
          createdAt: { gt: new Date(Date.now() - ttl) },
        },
        data: { bound: true },
      });
      if (!claimed.count) throw new NotFoundException('File not available');
      const { fileName, fileSize, fileType } =
        await db.privateFile.findUniqueOrThrow({
          where: { id },
          select: metadata,
        });
      await db.submissionFile.create({
        data: {
          submissionVersionId,
          fileName,
          fileSize,
          fileType,
          storageKey: id,
          fileUrl: '/api/files/' + id + '/download',
        },
      });
    }
  }
  download(userId: number, id: string) {
    return this.prisma.$transaction(
      async (db) => {
        const user = await this.actor(db, userId);
        const file = await db.privateFile.findUnique({
          where: { id },
          select: { ...metadata, bound: true, ownerId: true, createdAt: true },
        });
        if (!file) throw new NotFoundException();
        if (!file.bound) {
          if (file.ownerId !== userId || +file.createdAt <= Date.now() - ttl)
            throw new NotFoundException();
        } else {
          const assignment = this.scope(user);
          const linked =
            (await db.assignmentAttachment.findFirst({
              where: { storageKey: id, deletedAt: null, assignment },
              select: { id: true },
            })) ??
            (await db.submissionFile.findFirst({
              where: {
                storageKey: id,
                deletedAt: null,
                submissionVersion: {
                  deletedAt: null,
                  submission: {
                    deletedAt: null,
                    assignment,
                    ...(user.role === 'STUDENT'
                      ? {
                          members: {
                            some: {
                              deletedAt: null,
                              student: { deletedAt: null, userId },
                            },
                          },
                        }
                      : {}),
                  },
                },
              },
              select: { id: true },
            }));
          if (!linked) throw new NotFoundException();
        }
        return { ...file, ...(await this.storage.read(db, id)) };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
