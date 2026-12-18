import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { TeachingAccessService } from './teaching-access.service.js';

@Module({
  imports: [PrismaModule],
  providers: [TeachingAccessService],
  exports: [TeachingAccessService],
})
export class TeachingModule {}
