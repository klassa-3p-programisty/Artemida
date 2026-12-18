import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  Body,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiCookieAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../../generated/prisma/enums.js';
import { IdDto, PageQueryDto } from '../tasks/dto/task.dto.js';
import { Result, Errors } from '../tasks/tasks.swagger.js';
import { SubmitDto, SubmissionDto, ReceiptDto } from './dto/submission.dto.js';
import { SubmissionsService } from './submissions.service.js';
@Controller()
@ApiTags('Submissions')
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
@Errors(400, 401, 403, 404, 409, 500)
export class SubmissionsController {
  constructor(private readonly service: SubmissionsService) {}
  @Post('tasks/:id/submissions')
  @Roles(Role.STUDENT)
  @ApiOperation({
    summary: 'Submit individual homework as a student',
    description:
      'Own published class task only. Provide text or unbound personal file IDs. One submission, new versions only on teacher permission before the deadline. Exact retries return the original receipt. Invalid files return 404. Conflicting state or request ID returns 409.',
  })
  @Result(ReceiptDto, 201)
  @Errors(422)
  submit(
    @CurrentUser('id') user: number,
    @Param() params: IdDto,
    @Body() input: SubmitDto,
  ) {
    return this.service.submit(user, params.id, input);
  }
  @Get('tasks/:id/submissions')
  @ApiOperation({
    summary: 'List homework by task, newest ID first',
    description:
      'Teachers see their own assignment submissions. Students see only personal submissions in their current class.',
  })
  @Result(SubmissionDto, 200, true)
  list(
    @CurrentUser('id') user: number,
    @Param() params: IdDto,
    @Query() query: PageQueryDto,
  ) {
    return this.service.list(user, params.id, query);
  }
  @Get('submissions/:id')
  @ApiOperation({
    summary: 'Read submission history and released feedback',
    description:
      'Owning teacher or current class student member only. Versions newest first. Students see only their own results.',
  })
  @Result(SubmissionDto)
  get(@CurrentUser('id') user: number, @Param() params: IdDto) {
    return this.service.get(user, params.id);
  }
}
