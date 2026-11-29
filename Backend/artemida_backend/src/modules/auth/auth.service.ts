import { ForbiddenException, Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common'; //BadRequestException + 
import bcrypt from 'bcrypt';
import { UserStatus } from '../../generated/prisma/enums.js';
import { UserService } from '../users/user.service.js';

@Injectable()
export class AuthService {
  constructor(private readonly userService: UserService) {}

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
  
  //смена пароля при входе
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    if (newPassword !== confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
  
    const user = await this.userService.getUserById(userId);
  
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
  
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Invalid current password');
    }
  
    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException('New password must be different');
    }
  
    if (Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new BadRequestException('Password exceeds bcrypt limit');
    }
  
    const passwordHash = await bcrypt.hash(newPassword, 12);
  
    await this.userService.updatePassword(userId, passwordHash);
  
    return { message: 'Password changed successfully' };
  }
  // 1 короче валидация проверка, если 1 и 2 пароль не совпадают то бум бум капут
  // 2 проще говоря отдельная валидация юзера конкретно для начальной смены пароля
  // 3 сохраняем и хешируем новый пароль
  

}
