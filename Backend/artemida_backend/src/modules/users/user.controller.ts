import { Controller, Get, Req, UseGuards, Param, ParseIntPipe } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { UserService } from './user.service.js';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  @UseGuards(AuthGuard)
  getMe(@Req() req: any) {
    return this.userService.getMyProfile(req.user.id);
  }

  @Get('teachers/:id')
    @UseGuards(AuthGuard)
    getTeacher(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    ) {
    return this.userService.getTeacherProfile(id, req.user.role);
}
}