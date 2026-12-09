import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from '@nestjs/swagger';

import type { Request, Response } from 'express';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { AuthGuard } from './guards/auth.guard.js';

import { PasswordRecoveryDto } from './dto/password-recovery.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { PasswordChangeGuard } from './guards/password.change.guard.js';
import { AuthSessionDataDto } from './dto/auth.swagger.dto.js';

@Controller('auth')
@ApiTags('Authentication')
@ApiExtraModels(AuthSessionDataDto)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @ApiOperation({
    summary: 'Sign in and create a session',
    description: 'Validates the login and password, creates a server-side session, and sets the `connect.sid` HTTP-only cookie. Send that cookie with subsequent protected requests. The response also returns the authenticated user profile and whether a password change is required.',
  })
  @ApiBody({ type: LoginDto, description: 'Credentials for an existing account.' })
  @ApiCreatedResponse({
    description: 'Credentials are valid. The response sets the session cookie.',
    headers: { 'Set-Cookie': { description: 'HTTP-only session cookie. Store and resend it for protected endpoints.', schema: { type: 'string', example: 'connect.sid=s%3A...; Path=/; HttpOnly; SameSite=Lax' } } },
    schema: {
      allOf: [
        {
          type: 'object',
          required: ['success', 'message', 'data'],
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Operation completed successfully' },
            data: { $ref: getSchemaPath(AuthSessionDataDto) },
          },
        },
      ],
      example: { success: true, message: 'Operation completed successfully', data: { user: { id: 104, role: 'STUDENT', status: 'ACTIVE', name: 'Ada', surname: 'Lovelace', login: 'al123456', mustChangePassword: true }, role: 'STUDENT', mustChangePassword: true } },
    },
  })
  @ApiBadRequestResponse({ description: 'The request body is invalid. `login` and `password` must be strings; password must not be empty.', schema: { example: { success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: ['login must be a string'] } } } })
  @ApiUnauthorizedResponse({ description: 'The login does not exist or the password is incorrect. The same message is used for both cases.', schema: { example: { success: false, error: { code: 'AUTHENTICATION_ERROR', message: 'Invalid login or password', details: [] } } } })
  @ApiForbiddenResponse({ description: 'The account is blocked and cannot start a session.', schema: { example: { success: false, error: { code: 'AUTHORIZATION_ERROR', message: 'Account is not active', details: [] } } } })
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    const user = await this.authService.validateUser(dto.login, dto.password);

    await new Promise<void>((resolve, reject) => {
      request.session.regenerate((error) => (error ? reject(error) : resolve()));
    });
    request.session.userId = user.id;
    await new Promise<void>((resolve, reject) => {
      request.session.save((error) => (error ? reject(error) : resolve()));
    });

    return {
      user,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    };
  }

  @Post('password-recovery')
  async passwordRecovery(@Body() recoveryDto: PasswordRecoveryDto) {
    return await this.authService.requestPasswordRecovery(recoveryDto);
  }

  @Post('logout')
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Sign out', description: 'Destroys the current server-side session and clears the `connect.sid` cookie.' })
  @ApiCreatedResponse({ description: 'The session has been destroyed.', schema: { example: { success: true, message: 'Operation completed successfully', data: { message: 'Logged out successfully' } } }, headers: { 'Set-Cookie': { description: 'Clears the session cookie.', schema: { type: 'string', example: 'connect.sid=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT' } } } })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await new Promise<void>((resolve, reject) => {
      request.session.destroy((error) => (error ? reject(error) : resolve()));
    });
    response.clearCookie('connect.sid');
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiCookieAuth('sessionCookie')
  @ApiOperation({ summary: 'Get the current session user', description: 'Returns the user profile associated with the `connect.sid` session cookie. Use this endpoint to restore the signed-in user after a page reload.' })
  @ApiOkResponse({
    description: 'Current authenticated user and role.',
    schema: {
      allOf: [{
        type: 'object',
        required: ['success', 'message', 'data'],
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
          data: { $ref: getSchemaPath(AuthSessionDataDto) },
        },
      }],
      example: { success: true, message: 'Operation completed successfully', data: { user: { id: 104, role: 'STUDENT', status: 'ACTIVE', name: 'Ada', surname: 'Lovelace', login: 'al123456', mustChangePassword: true }, role: 'STUDENT', mustChangePassword: true } },
    },
  })
  @ApiUnauthorizedResponse({ description: 'Session cookie is missing, invalid, or expired, or the account is not active.', schema: { example: { success: false, error: { code: 'AUTHENTICATION_ERROR', message: 'Authentication required', details: [] } } } })
  me(@Req() request: Request) {
    return {
      user: request.user,
      role: request.user?.role,
      mustChangePassword: request.user?.mustChangePassword,
    };
  } 

  @Post('change-password')
  @UseGuards(PasswordChangeGuard)
  async changePassword(
  @Req() request: Request,
  @Body() dto: ChangePasswordDto,
  ) {
  return this.authService.changePassword(
    request.user!.id,
    dto.currentPassword,
    dto.newPassword,
    dto.confirmPassword,
  );
  }
}
