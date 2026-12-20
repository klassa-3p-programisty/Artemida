import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SftpStorage, digest } from './sftp.storage.js';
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
    private readonly sftp: SftpStorage,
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
  private sweeping = false;
  async cleanup() {
    if (this.sweeping) return;
    this.sweeping = true;
    try {
      const expired = { lte: new Date(Date.now() - ttl) };
      await this.prisma.privateFile.deleteMany({
        where: { bound: false, sftpState: null, createdAt: expired },
      });
      if (!this.sftp.enabled) return;
      await this.prisma.privateFile.updateMany({
        where: {
          bound: false,
          OR: [
            { sftpState: 'READY', createdAt: expired },
            {
              sftpState: 'STAGING',
              createdAt: { lte: new Date(Date.now() - 3600000) },
            },
          ],
        },
        data: { sftpState: 'DELETING' },
      });
      const pending = await this.prisma.privateFile.findMany({
        where: { sftpState: 'DELETING', bound: false },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
        take: 100,
      });
      for (const { id } of pending) await this.purge(id);
    } finally {
      this.sweeping = false;
    }
  }
  private async purge(id: string) {
    try {
      await this.sftp.remove(id);
      await this.prisma.privateFile.deleteMany({
        where: { id, bound: false, sftpState: 'DELETING' },
      });
      return true;
    } catch {
      Logger.warn('Remote cleanup deferred for ' + id, 'FilesService');
      return false;
    }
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
  private async authorizeUpload(db: Db, userId: number, assignmentId?: number) {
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
  }
  async upload(userId: number, batch: Upload[], assignmentId?: number) {
    if (!batch?.length) throw new BadRequestException('Files required');
    await this.authorizeUpload(this.prisma, userId, assignmentId);
    const validated = await Promise.all(batch.map(validateFile));
    const staged = this.sftp.enabled
      ? validated.map(({ content, ...fields }) => ({
          ...fields,
          id: randomUUID(),
          ownerId: userId,
          sha256: digest(content),
          sftpState: 'STAGING' as const,
        }))
      : [];
    if (staged.length)
      await this.prisma.privateFile.createMany({ data: staged });
    try {
      const deadline = Date.now() + 1800000;
      for (const [i, row] of staged.entries()) {
        if (Date.now() >= deadline) throw new ServiceUnavailableException();
        await this.sftp.write(row.id, validated[i].content, row.sha256);
      }
      return await this.prisma.$transaction(async (db) => {
        await this.authorizeUpload(db, userId, assignmentId);
        const result = [];
        const bound = assignmentId !== undefined;
        for (const [i, data] of validated.entries()) {
          const row = staged[i];
          const file = row
            ? await db.privateFile.update({
                where: { id: row.id, sftpState: 'STAGING', bound: false },
                data: { sftpState: 'READY', bound, createdAt: new Date() },
                select: metadata,
              })
            : await this.storage.save(db, { ...data, ownerId: userId, bound });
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
    } catch (error) {
      // Only claim rows still in staging. A lost commit response must never delete published files.
      if (staged.length) {
        const failed = await this.prisma.privateFile.updateManyAndReturn({
          where: {
            id: { in: staged.map((row) => row.id) },
            sftpState: 'STAGING',
            bound: false,
          },
          data: { sftpState: 'DELETING' },
          select: { id: true },
        });
        for (const row of failed) if (!(await this.purge(row.id))) break;
      }
      throw error;
    }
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
          OR: [{ sftpState: null }, { sftpState: 'READY' }],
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
  async download(userId: number, id: string) {
    const file = await this.prisma.$transaction(
      async (db) => {
        const user = await this.actor(db, userId);
        const file = await db.privateFile.findUnique({
          where: { id },
          select: {
            ...metadata,
            sftpState: true,
            sha256: true,
            bound: true,
            ownerId: true,
            createdAt: true,
          },
        });
        if (!file || (file.sftpState !== null && file.sftpState !== 'READY'))
          throw new NotFoundException();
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
        return file;
      },
      { isolationLevel: 'RepeatableRead' },
    );
    const content = file.sha256
      ? await this.sftp.read(id, file.fileSize, file.sha256)
      : (await this.storage.read(this.prisma, id)).content;
    if (!content) throw new NotFoundException();
    return { ...file, content };
  }
}
