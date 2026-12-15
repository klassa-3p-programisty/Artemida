import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role, UserStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';

type Db = Prisma.TransactionClient;
type Actor = { id: number; role: Role };

@Injectable()
export class TeachingAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async actor(userId: number, db: Db = this.prisma): Promise<Actor> {
    const user = await db.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, role: true, status: true, mustChangePassword: true },
    });
    if (!user || user.status === UserStatus.BLOCKED)
      throw new UnauthorizedException();
    if (
      user.status !== UserStatus.ACTIVE ||
      user.mustChangePassword ||
      ![Role.ADMIN, Role.TEACHER, Role.STUDENT].some(
        (role) => role === user.role,
      )
    ) {
      throw new ForbiddenException(
        'Lookup access requires an active ADMIN, TEACHER or STUDENT account',
      );
    }
    return user;
  }

  activeAssignment(): Prisma.TeacherAssignmentWhereInput {
    return {
      deletedAt: null,
      schoolClass: { deletedAt: null },
      subject: { deletedAt: null },
      teacher: {
        deletedAt: null,
        user: {
          deletedAt: null,
          status: UserStatus.ACTIVE,
          mustChangePassword: false,
          role: Role.TEACHER,
        },
      },
    };
  }

  classScope(actor: Actor): Prisma.SchoolClassWhereInput {
    switch (actor.role) {
      case Role.ADMIN:
        return { deletedAt: null };
      case Role.TEACHER:
        return {
          deletedAt: null,
          assignments: {
            some: {
              AND: [this.activeAssignment(), { teacher: { userId: actor.id } }],
            },
          },
        };
      case Role.STUDENT:
        return {
          deletedAt: null,
          students: { some: { userId: actor.id, deletedAt: null } },
        };
      default:
        throw new ForbiddenException();
    }
  }

  subjectScope(actor: Actor, classId?: number): Prisma.SubjectWhereInput {
    if (actor.role === Role.ADMIN && classId === undefined)
      return { deletedAt: null };
    return {
      deletedAt: null,
      assignments: {
        some: {
          AND: [
            this.activeAssignment(),
            {
              ...(classId === undefined ? {} : { classId }),
              ...(actor.role === Role.TEACHER
                ? { teacher: { userId: actor.id } }
                : {}),
              schoolClass: this.classScope(actor),
            },
          ],
        },
      },
    };
  }

  async requireClass(
    actor: Actor,
    classId: number,
    db: Db = this.prisma,
  ): Promise<void> {
    this.validateId(classId);
    const found = await db.schoolClass.findFirst({
      where: { id: classId, AND: [this.classScope(actor)] },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Class not found');
  }

  // Future Tasks writes should pass their transaction and reapply this predicate
  // to the write; never authorize separate class and subject membership checks.
  teachingAssignmentScope(
    userId: number,
    classId: number,
    subjectId: number,
  ): Prisma.TeacherAssignmentWhereInput {
    this.validateId(classId);
    this.validateId(subjectId);
    return {
      AND: [
        this.activeAssignment(),
        { teacher: { userId }, classId, subjectId },
      ],
    };
  }

  async requireTeachingAssignment(
    userId: number,
    classId: number,
    subjectId: number,
    db: Db = this.prisma,
  ) {
    const actor = await this.actor(userId, db);
    if (actor.role !== Role.TEACHER)
      throw new ForbiddenException('Teaching assignment requires a teacher');
    const assignment = await db.teacherAssignment.findFirst({
      where: this.teachingAssignmentScope(actor.id, classId, subjectId),
      select: { id: true, classId: true, subjectId: true },
    });
    if (!assignment)
      throw new NotFoundException('Teaching assignment not found');
    return assignment;
  }

  private validateId(id: number): void {
    if (!Number.isInteger(id) || id < 1 || id > 2147483647)
      throw new BadRequestException('Invalid identifier');
  }
}
