import { Global, Module } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { TaskDto } from '../tasks/dto/task.dto.js';
import { TASK_LIFECYCLE } from '../tasks/tasks.service.js';
import { DeadlinesService } from './deadlines.service.js';

// Extend the task contract only when the lifecycle provider is installed.
ApiPropertyOptional({
  type: String,
  enum: [
    'NOT_SUBMITTED',
    'MISSED',
    'PENDING',
    'IN_REVIEW',
    'REVIEWED',
    'CORRECTION_REQUESTED',
    'RETURNED',
  ],
  example: 'PENDING',
  description:
    'Student only. Latest personal version. No correction at or after the UTC deadline. Closed tasks archive six calendar months after deadline.',
})(TaskDto.prototype, 'studentStatus');
@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    DeadlinesService,
    { provide: TASK_LIFECYCLE, useExisting: DeadlinesService },
  ],
  exports: [DeadlinesService, TASK_LIFECYCLE],
})
export class DeadlinesModule {}
