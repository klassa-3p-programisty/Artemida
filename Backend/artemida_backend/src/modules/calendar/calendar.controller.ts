import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
  applyDecorators,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiExtraModels,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { Role } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CalendarService } from './calendar.service.js';
import {
  CalendarEventDto,
  CalendarEventsQuery,
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto.js';

const eventExample = {
  id: 42,
  title: 'Mathematics exam',
  description: 'Bring a calculator.',
  startAt: '2026-12-15T09:00:00.000Z',
  endAt: '2026-12-15T10:00:00.000Z',
  allDay: false,
  type: 'EXAM',
  visibility: 'CLASS',
  classId: 1,
  createdById: 7,
  createdAt: '2026-12-14T09:00:00.000Z',
  updatedAt: '2026-12-14T09:00:00.000Z',
};

function EventResponse(status = 200, array = false) {
  return ApiResponse({
    status,
    description: 'Shared calendar event data in the standard success envelope.',
    schema: {
      type: 'object',
      required: ['success', 'data', 'message'],
      properties: {
        success: { type: 'boolean', enum: [true] },
        message: { type: 'string' },
        data: array
          ? { type: 'array', items: { $ref: getSchemaPath(CalendarEventDto) } }
          : { $ref: getSchemaPath(CalendarEventDto) },
      },
      example: {
        success: true,
        data: array ? [eventExample] : eventExample,
        message: 'Operation completed successfully',
      },
    },
  });
}

function EventId() {
  return ApiParam({
    name: 'id',
    schema: { type: 'integer', minimum: 1, maximum: 2147483647, example: 42 },
    description:
      'Positive event ID; missing, deleted and inaccessible events all return 404.',
  });
}

function CalendarErrors() {
  return applyDecorators(
    ...[
      [
        400,
        'HTTP_400',
        'Invalid event state, date range, timestamp or ID. DTO validation errors use VALIDATION_ERROR with string details.',
      ],
      [
        401,
        'AUTHENTICATION_ERROR',
        'Session missing or expired, account deleted or blocked. Sign in with POST /auth/login.',
      ],
      [
        403,
        'AUTHORIZATION_ERROR',
        'Role, account state or event ownership does not permit this operation. Pending accounts must complete password change.',
      ],
      [
        404,
        'HTTP_404',
        'Event or class not found, deleted or inaccessible. No existence information is disclosed.',
      ],
      [409, 'HTTP_409', 'Concurrent calendar changes; retry the request.'],
      [
        500,
        'INTERNAL_SERVER_ERROR',
        'Internal server error; no database details are returned.',
      ],
    ].map(([status, code, description]) =>
      ApiResponse({
        status: Number(status),
        description: String(description),
        schema: {
          type: 'object',
          required: ['success', 'error'],
          properties: {
            success: { type: 'boolean', enum: [false] },
            error: {
              type: 'object',
              required: ['code', 'message', 'details'],
              properties: {
                code: { type: 'string', example: code },
                message: { type: 'string' },
                details: { type: 'array', items: { type: 'string' } },
              },
            },
          },
          example: {
            success: false,
            error: {
              code,
              message:
                Number(status) === 500 ? 'Internal server error' : description,
              details: [],
            },
          },
        },
      }),
    ),
  );
}

@Controller('calendar/events')
@ApiTags('Calendar')
@ApiCookieAuth('sessionCookie')
@ApiExtraModels(CalendarEventDto)
@CalendarErrors()
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.TEACHER, Role.STUDENT)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Get()
  @ApiOperation({
    summary: 'List accessible events overlapping a date range',
    description:
      'ADMIN: all shared events. TEACHER: school-wide and active assigned classes. STUDENT: school-wide and current active class. Required interval [from,to), maximum 366 days. Overlap: startAt < to AND endAt > from. Ordered by startAt then id ascending. classId selects only that class and excludes school-wide events. Legacy private records are excluded.',
  })
  @EventResponse(200, true)
  list(@CurrentUser('id') userId: number, @Query() query: CalendarEventsQuery) {
    return this.calendarService.list(userId, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get an accessible event',
    description:
      'Uses the same role and class scope as the list. A missing, deleted or inaccessible event returns the same 404 response.',
  })
  @EventId()
  @EventResponse()
  get(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.calendarService.get(userId, id);
  }

  @Post()
  @Roles(Role.ADMIN, Role.TEACHER)
  @ApiOperation({
    summary: 'Create a shared event',
    description:
      'ADMIN may create SCHOOL or CLASS events. TEACHER may create CLASS events only for active assigned classes. createdById is always derived from the session. All-day intervals use midnight UTC and an exclusive end. Unknown input properties are rejected.',
  })
  @EventResponse(201)
  create(
    @CurrentUser('id') userId: number,
    @Body() dto: CreateCalendarEventDto,
  ) {
    return this.calendarService.create(userId, dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.TEACHER)
  @ApiOperation({
    summary: 'Update a shared event',
    description:
      'ADMIN may update any shared event. TEACHER may update only their own CLASS events while still assigned to the original and resulting classes. Validates the complete merged state. Changing CLASS to SCHOOL requires classId: null in the same request. Null is accepted only for description and classId. Omitted fields are unchanged; an empty object is valid.',
  })
  @EventId()
  @EventResponse()
  update(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.calendarService.update(userId, id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.TEACHER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a shared event',
    description:
      'Soft-deletes an event. ADMIN may delete any shared event. TEACHER may delete only their own CLASS event with a current active class assignment. Subsequent reads and deletes return 404.',
  })
  @EventId()
  @ApiResponse({
    status: 204,
    description: 'Deleted successfully. Empty response body.',
  })
  delete(
    @CurrentUser('id') userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.calendarService.delete(userId, id);
  }
}
