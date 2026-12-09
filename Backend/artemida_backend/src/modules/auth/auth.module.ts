import { Module } from '@nestjs/common';

import { UserModule } from '../users/user.module.js';
import { PrismaModule } from '../../prismaORM/prisma.module.js';

import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';

import { AuthGuard } from './guards/auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { PasswordChangeGuard } from './guards/password.change.guard.js';

@Module({
  imports: [UserModule, PrismaModule],
  providers: [
    AuthService,
    AuthGuard,
    RolesGuard,
    PasswordChangeGuard,
  ],
  controllers: [AuthController],
  exports: [AuthGuard, RolesGuard],
})
export class AuthModule {}