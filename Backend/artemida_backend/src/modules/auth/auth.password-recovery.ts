import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { PasswordRecoveryDto } from './dto/password-recovery.dto.js';

@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Post('password-recovery')
    @HttpCode(HttpStatus.ACCEPTED)
    passwordRecovery(@Body() dto: PasswordRecoveryDto) {
        return this.authService.requestPasswordRecovery(dto);
    }
}