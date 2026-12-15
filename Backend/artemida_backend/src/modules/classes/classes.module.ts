import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UserModule } from '../users/user.module.js';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { TeachingModule } from '../teaching/teaching.module.js';
import { ClassesController } from './classes.controller.js';
import { ClassesService } from './classes.service.js';

@Module({
  imports: [AuthModule, UserModule, PrismaModule, TeachingModule],
  controllers: [ClassesController],
  providers: [ClassesService],
})
export class ClassesModule {}
