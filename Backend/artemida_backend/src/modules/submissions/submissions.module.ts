import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UserModule } from '../users/user.module.js';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { SubmissionsController } from './submissions.controller.js';
import { SubmissionsService } from './submissions.service.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { FilesModule } from '../files/files.module.js';
import { DeadlinesModule } from '../deadlines/deadlines.module.js';
@Module({
  imports: [
    AuthModule,
    UserModule,
    PrismaModule,
    TasksModule,
    FilesModule,
    DeadlinesModule,
  ],
  controllers: [SubmissionsController],
  providers: [SubmissionsService],
  exports: [SubmissionsService],
})
export class SubmissionsModule {}
