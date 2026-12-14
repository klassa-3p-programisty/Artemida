import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { Role, UserStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';
import {
  CalendarEventDto,
  CalendarEventsQuery,
  CreateCalendarEventDto,
  MAX_CALENDAR_RANGE_DAYS,
  SHARED_VISIBILITIES,
  UpdateCalendarEventDto,
} from './dto/calendar.dto.js';

type Actor = { id: number; role: Role };
type Db = Prisma.TransactionClient;
const eventSelect = {
  id: true,
  title: true,
  description: true,
  startAt: true,
  endAt: true,
  allDay: true,
  type: true,
  visibility: true,
  classId: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CalendarEventSelect;
type EventRecord = Prisma.CalendarEventGetPayload<{
  select: typeof eventSelect;
}>;
type EventState = Pick<
  EventRecord,
  | 'title'
  | 'description'
  | 'startAt'
  | 'endAt'
  | 'allDay'
  | 'type'
  | 'visibility'
  | 'classId'
>;

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: number,
    query: CalendarEventsQuery,
  ): Promise<CalendarEventDto[]> {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (
      !Number.isFinite(+from) ||
      !Number.isFinite(+to) ||
      +from >= +to ||
      +to - +from > MAX_CALENDAR_RANGE_DAYS * 86400000
    ) {
      throw new BadRequestException(
        'from must precede to; the range must not exceed 366 days',
      );
    }
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      if (query.classId !== undefined)
        await this.requireClass(db, actor, query.classId);
      const events = await db.calendarEvent.findMany({
        where: {
          AND: [this.readScope(actor)],
          startAt: { lt: to },
          endAt: { gt: from },
          ...(query.type !== undefined ? { type: query.type } : {}),
          ...(query.classId !== undefined ? { classId: query.classId } : {}),
        },
        orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
        select: eventSelect,
      });
      return events.map((event) => this.response(event));
    });
  }

  async get(userId: number, id: number): Promise<CalendarEventDto> {
    this.validateId(id);
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      return this.response(await this.findEvent(db, actor, id));
    });
  }

  async create(
    userId: number,
    dto: CreateCalendarEventDto,
  ): Promise<CalendarEventDto> {
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      this.requireWriter(actor);
      const state: EventState = {
        title: dto.title.trim(),
        description: dto.description ?? null,
        startAt: new Date(dto.startAt),
        endAt: new Date(dto.endAt),
        allDay: dto.allDay ?? false,
        type: dto.type,
        visibility: dto.visibility,
        classId: dto.classId ?? null,
      };
      this.validateState(state);
      await this.requireTarget(db, actor, state);
      return this.response(
        await db.calendarEvent.create({
          data: { ...state, createdById: actor.id },
          select: eventSelect,
        }),
      );
    });
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateCalendarEventDto,
  ): Promise<CalendarEventDto> {
    this.validateId(id);
    return this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      this.requireWriter(actor);
      const event = await this.findEvent(db, actor, id);
      this.requireOwner(actor, event);
      // Merge explicitly: never accept client-supplied ownership or persistence fields.
      const state: EventState = {
        title: dto.title !== undefined ? dto.title.trim() : event.title,
        description:
          dto.description !== undefined ? dto.description : event.description,
        startAt:
          dto.startAt !== undefined ? new Date(dto.startAt) : event.startAt,
        endAt: dto.endAt !== undefined ? new Date(dto.endAt) : event.endAt,
        allDay: dto.allDay !== undefined ? dto.allDay : event.allDay,
        type: dto.type !== undefined ? dto.type : event.type,
        visibility:
          dto.visibility !== undefined ? dto.visibility : event.visibility,
        classId: dto.classId !== undefined ? dto.classId : event.classId,
      };
      this.validateState(state);
      await this.requireTarget(db, actor, state);
      return this.response(
        await db.calendarEvent.update({
          where: {
            id,
            AND: [this.readScope(actor)],
            ...(actor.role === Role.TEACHER
              ? { createdById: actor.id, visibility: 'CLASS' }
              : {}),
          },
          data: state,
          select: eventSelect,
        }),
      );
    });
  }

  async delete(userId: number, id: number): Promise<void> {
    this.validateId(id);
    await this.transaction(async (db) => {
      const actor = await this.actor(db, userId);
      this.requireWriter(actor);
      const event = await this.findEvent(db, actor, id);
      this.requireOwner(actor, event);
      const result = await db.calendarEvent.updateMany({
        where: {
          id,
          AND: [this.readScope(actor)],
          ...(actor.role === Role.TEACHER
            ? { createdById: actor.id, visibility: 'CLASS' }
            : {}),
        },
        data: { deletedAt: new Date() },
      });
      if (result.count !== 1)
        throw new NotFoundException('Calendar event not found');
    });
  }

  private async actor(db: Db, userId: number): Promise<Actor> {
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
        'Calendar access requires an active ADMIN, TEACHER or STUDENT account',
      );
    }
    return user;
  }

  private classScope(actor: Actor): Prisma.SchoolClassWhereInput {
    if (actor.role === Role.ADMIN) return { deletedAt: null };
    if (actor.role === Role.TEACHER)
      return {
        deletedAt: null,
        assignments: {
          some: {
            deletedAt: null,
            teacher: { userId: actor.id, deletedAt: null },
            subject: { deletedAt: null },
          },
        },
      };
    return {
      deletedAt: null,
      students: { some: { userId: actor.id, deletedAt: null } },
    };
  }

  private readScope(actor: Actor): Prisma.CalendarEventWhereInput {
    return {
      deletedAt: null,
      visibility: { in: [...SHARED_VISIBILITIES] },
      ...(actor.role === Role.ADMIN
        ? {}
        : {
            OR: [
              { visibility: 'SCHOOL' },
              { visibility: 'CLASS', schoolClass: this.classScope(actor) },
            ],
          }),
    };
  }

  private async findEvent(
    db: Db,
    actor: Actor,
    id: number,
  ): Promise<EventRecord> {
    const event = await db.calendarEvent.findFirst({
      where: { id, AND: [this.readScope(actor)] },
      select: eventSelect,
    });
    if (!event) throw new NotFoundException('Calendar event not found');
    return event;
  }

  private async requireClass(
    db: Db,
    actor: Actor,
    classId: number,
  ): Promise<void> {
    const schoolClass = await db.schoolClass.findFirst({
      where: { id: classId, AND: [this.classScope(actor)] },
      select: { id: true },
    });
    if (!schoolClass) throw new NotFoundException('Class not found');
  }

  private requireWriter(actor: Actor): void {
    if (actor.role !== Role.ADMIN && actor.role !== Role.TEACHER)
      throw new ForbiddenException(
        'Calendar changes are not allowed for this role',
      );
  }

  private requireOwner(actor: Actor, event: EventRecord): void {
    if (
      actor.role === Role.TEACHER &&
      (event.createdById !== actor.id || event.visibility !== 'CLASS')
    ) {
      throw new ForbiddenException(
        'Teachers may change only their own accessible class events',
      );
    }
  }

  private async requireTarget(
    db: Db,
    actor: Actor,
    state: EventState,
  ): Promise<void> {
    if (actor.role === Role.TEACHER && state.visibility !== 'CLASS')
      throw new ForbiddenException(
        'Teachers may create and move events only within their assigned classes',
      );
    if (state.classId !== null)
      await this.requireClass(db, actor, state.classId);
  }

  private validateState(state: EventState): void {
    if (
      !state.title ||
      state.title.length > 160 ||
      (state.description !== null && state.description.length > 5000)
    ) {
      throw new BadRequestException('Invalid title or description length');
    }
    if (
      !state.endAt ||
      !Number.isFinite(+state.startAt) ||
      !Number.isFinite(+state.endAt) ||
      +state.startAt >= +state.endAt
    ) {
      throw new BadRequestException('startAt must be earlier than endAt');
    }
    if (
      (state.visibility === 'SCHOOL' && state.classId !== null) ||
      (state.visibility === 'CLASS' && state.classId === null)
    ) {
      throw new BadRequestException(
        'CLASS events require classId; SCHOOL events require classId to be null',
      );
    }
    if (
      state.allDay &&
      (+state.startAt % 86400000 !== 0 || +state.endAt % 86400000 !== 0)
    ) {
      throw new BadRequestException(
        'All-day event boundaries must be midnight UTC, with an exclusive end',
      );
    }
  }

  private validateId(id: number): void {
    if (!Number.isInteger(id) || id < 1 || id > 2147483647)
      throw new BadRequestException('id must be a positive 32-bit integer');
  }

  private response(event: EventRecord): CalendarEventDto {
    // Shared-state database CHECK guarantees these; legacy rows never enter this API.
    if (!event.endAt || event.visibility === 'LEGACY_PRIVATE')
      throw new Error('Invalid shared calendar state');
    return {
      ...event,
      startAt: event.startAt.toISOString(),
      endAt: event.endAt.toISOString(),
      visibility: event.visibility,
      createdAt: event.createdAt.toISOString(),
      updatedAt: event.updatedAt.toISOString(),
    };
  }

  private async transaction<T>(operation: (db: Db) => Promise<T>): Promise<T> {
    // Keep permission checks and the merged PATCH state in one serializable snapshot.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034') continue;
          if (error.code === 'P2025')
            throw new NotFoundException('Calendar event not found');
          if (error.code === 'P2003')
            throw new BadRequestException(
              'Calendar relation is no longer available',
            );
        }
        throw error;
      }
    }
    throw new ConflictException(
      'Calendar changed concurrently; retry the request',
    );
  }
}
