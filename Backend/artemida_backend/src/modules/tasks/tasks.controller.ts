import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Query,
  Param,
  UsePipes,
  ValidationPipe,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../../generated/prisma/enums.js';
import { TasksService } from './tasks.service.js';
import {
  CreateTaskDto,
  UpdateTaskDto,
  TasksQueryDto,
  TaskDto,
  TaskPageDto,
  IdDto,
} from './dto/task.dto.js';
import { Result, Errors } from './tasks.swagger.js';
@Controller('tasks')
@ApiTags('Tasks')
@ApiCookieAuth('sessionCookie')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.TEACHER, Role.STUDENT)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Errors(400, 401, 403, 409, 500)
export class TasksController {
  constructor(private readonly service: TasksService) {}
  @Get()
  @ApiOperation({
    summary: 'List tasks, newest ID first',
    description:
      'Active teachers see own tasks. Students see published and closed tasks in their current class. Filters intersect. Concurrent changes may return 409.',
  })
  @Result(TaskPageDto)
  list(@CurrentUser('id') user: number, @Query() query: TasksQueryDto) {
    return this.service.list(user, query);
  }
  @Get(':id')
  @ApiOperation({
    summary:
      'Get a task in the teacher’s own context or a visible task in the student’s class',
  })
  @Result(TaskDto)
  @Errors(404)
  get(@CurrentUser('id') user: number, @Param() params: IdDto) {
    return this.service.get(user, params.id);
  }
  @Post()
  @Roles(Role.TEACHER)
  @ApiOperation({
    summary: 'Create a task as the assigned teacher',
    description:
      'Requires one active context matching both identifiers. Defaults to a private draft.',
  })
  @Result(TaskDto, 201)
  @Errors(404)
  create(@CurrentUser('id') user: number, @Body() input: CreateTaskDto) {
    return this.service.create(user, input);
  }
  @Patch(':id')
  @Roles(Role.TEACHER)
  @ApiOperation({
    summary: 'Edit or publish an owned task as teacher',
    description:
      'Supply at least one field. Published tasks cannot revert to drafts. Closed, expired published and archived tasks are immutable.',
  })
  @Result(TaskDto)
  @Errors(404)
  update(
    @CurrentUser('id') user: number,
    @Param() params: IdDto,
    @Body() input: UpdateTaskDto,
  ) {
    return this.service.update(user, params.id, input);
  }
  @Delete(':id')
  @Roles(Role.TEACHER)
  @ApiOperation({
    summary: 'Archive an owned task as teacher',
    description:
      'Idempotent. Preserves submissions and grades. Permanent deletion policy pending approval.',
  })
  @Result(TaskDto)
  @Errors(404)
  archive(@CurrentUser('id') user: number, @Param() params: IdDto) {
    return this.service.archive(user, params.id);
  }
}
