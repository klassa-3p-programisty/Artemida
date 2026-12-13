import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
    ForbiddenException,
  } from '@nestjs/common';
  
  import type { Request } from 'express';
  import { UserService } from '../../users/user.service.js';
  import { UserStatus } from '../../../generated/prisma/enums.js';
  
  @Injectable()
  export class PasswordChangeGuard implements CanActivate {
    constructor(private readonly userService: UserService) {}
  
    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest<Request>();
      const userId = request.session?.userId;
  
      if (!userId) {
        throw new UnauthorizedException();
      }
  
      const user = await this.userService.getUserById(userId);
  
      if (!user) {
        throw new UnauthorizedException();
      }
  
      if (
        user.status !== UserStatus.PENDING ||
        !user.mustChangePassword
      ) {
        throw new ForbiddenException('Password change not allowed');
      }
  
      const { passwordHash, ...safeUser } = user;
      void passwordHash;
  
      request.user = safeUser;
      return true;
    }
  }