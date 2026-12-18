import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UserModule } from '../users/user.module.js';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { ReviewsController } from './reviews.controller.js';
import { ReviewsService } from './reviews.service.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { SubmissionsModule } from '../submissions/submissions.module.js';
import { DeadlinesModule } from '../deadlines/deadlines.module.js';
@Module({
  imports: [
    AuthModule,
    UserModule,
    PrismaModule,
    TasksModule,
    SubmissionsModule,
    DeadlinesModule,
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
