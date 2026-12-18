import {
  Controller,
  Get,
  Post,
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
import {
  CorrectionDto,
  ReviewDto,
  QueueDto,
  ReviewReceiptDto,
} from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';
@Controller()
@ApiTags('Reviews')
@ApiCookieAuth('sessionCookie')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.TEACHER)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@Errors(400, 401, 403, 409, 500)
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}
  @Get('reviews/queue')
  @ApiOperation({
    summary: 'List individual homework awaiting this teacher’s review',
    description:
      'Active teachers only. Latest pending or in-review version in owned published or closed tasks, oldest submission time first.',
  })
  @Result(QueueDto)
  queue(@CurrentUser('id') user: number, @Query() query: PageQueryDto) {
    return this.service.queue(user, query);
  }
  @Post('submissions/:id/review')
  @ApiOperation({
    summary: 'Grade the latest version as the owning teacher',
    description:
      'Published and closed individual tasks. An initial review requires a pending version. Replace a reviewed grade only with its current expectedHistoryId. Omitted optional fields are cleared on replacement. Stale versions or revisions return 409.',
  })
  @Result(ReviewReceiptDto, 201)
  @Errors(404)
  review(
    @CurrentUser('id') user: number,
    @Param() params: IdDto,
    @Body() input: ReviewDto,
  ) {
    return this.service.record(user, params.id, input);
  }
  @Post('submissions/:id/correction')
  @ApiOperation({
    summary:
      'Return the latest version for one correction as the owning teacher',
    description:
      'Only pending or in-review individual work before the UTC deadline. Grants one resubmission. Expired, stale or already reviewed versions return 409.',
  })
  @Result(ReviewReceiptDto, 201)
  @Errors(404)
  correction(
    @CurrentUser('id') user: number,
    @Param() params: IdDto,
    @Body() input: CorrectionDto,
  ) {
    return this.service.record(user, params.id, input);
  }
}
