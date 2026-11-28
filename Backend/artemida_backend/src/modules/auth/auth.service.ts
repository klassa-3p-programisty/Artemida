import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { UserStatus } from '../../generated/prisma/enums.js';
import { UserService } from '../users/user.service.js';
import { PasswordRecoveryDto } from './dto/password-recovery.dto.js';
import { PrismaService } from '../../prismaORM/prisma.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly prisma: PrismaService,
  ) {}

  async validateUser(login: string, password: string) {
    const user = await this.userService.getUserByLogin(login);

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid login or password');
    }

    //TODO: ?
    if (user.status === UserStatus.BLOCKED) {
      throw new ForbiddenException('Account is not active');
    }

    const { passwordHash, ...safeUser } = user;
    void passwordHash;
    return safeUser;
  }

  async requestPasswordRecovery(dto: PasswordRecoveryDto) {
    const login = dto.login.trim();
    const user = await this.prisma.user.findUnique({ where: { login }});
    
    if(user) {
      const existing = await this.prisma.passwordResetRequest.findFirst({
        where: {userId: user.id, status: 'PENDING'},
      });

      if(!existing) {
        const admins = await this.prisma.user.findMany({
          where: { role: 'ADMIN'},
          select: { id: true },
        });

      await this.prisma.$transaction([
        this.prisma.passwordResetRequest.create({
          data: { userId: user.id },
        }),
        this.prisma.notification.createMany({
            data: admins.map((admin) => ({
              userId: admin.id,
              type: 'PASSWORD_RECOVERY',
              title: 'Password recovery request',
              content: `${user.name} ${user.surname} (${login}) requested a password recovery`,
            })),
          }),
        ]);
      }
    }
    return {
      message: 'Administrator got your request'
    };
  }
}
