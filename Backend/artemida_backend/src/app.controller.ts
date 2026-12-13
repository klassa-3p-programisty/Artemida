import { Body, Controller, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBody, ApiCreatedResponse, ApiExtraModels, ApiOperation, ApiTags, getSchemaPath } from '@nestjs/swagger';
import { AppService } from './app.service.js';
import { UserService } from './modules/users/user.service.js';
import { CreateUserDto } from './modules/users/dto/create-user.dto.js';
import { CreateUsersDto } from './modules/users/dto/create-users.dto.js';
import { CreatedUserDto, CreateUserCredentialsDto } from './modules/auth/dto/auth.swagger.dto.js';

@Controller()
@ApiTags('User provisioning')
@ApiExtraModels(CreateUserDto, CreateUsersDto, CreatedUserDto, CreateUserCredentialsDto)
export class AppController {
  constructor(private readonly appService: AppService, private readonly user: UserService) {}

  @Post("create")
  @ApiOperation({
    summary: 'Create one or more user accounts',
    description: 'Creates user accounts and returns each generated login and initial password. Save the credentials when received; the API does not provide another endpoint to retrieve the generated password. The current endpoint has no authentication guard, so it is publicly accessible. `classId` is accepted in the request DTO but is not currently used to assign a class.',
  })
  @ApiBody({
    description: 'Send either one user object or an object with a `users` array. Do not send both formats at once.',
    schema: {
      oneOf: [
        { $ref: getSchemaPath(CreateUserDto) },
        { $ref: getSchemaPath(CreateUsersDto) },
      ],
    },
    examples: {
      single: {
        summary: 'Create one account',
        value: { role: 'STUDENT', name: 'Ada', surname: 'Lovelace', classId: 3 },
      },
      batch: {
        summary: 'Create several accounts',
        value: { users: [{ role: 'STUDENT', name: 'Ada', surname: 'Lovelace' }, { role: 'TEACHER', name: 'Grace', surname: 'Hopper' }] },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'Account(s) created. Passwords are returned only in this response.',
    content: {
      'application/json': {
        schema: {
          type: 'object',
          required: ['success', 'data', 'message'],
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string', example: 'Operation completed successfully' },
            data: {
              oneOf: [
                { $ref: getSchemaPath(CreatedUserDto) },
                {
                  type: 'object',
                  description: 'Current batch response: an object keyed by zero-based indexes. Each value contains login and password.',
                  additionalProperties: { $ref: getSchemaPath(CreateUserCredentialsDto) },
                },
              ],
            },
          },
        },
        examples: {
          single: {
            summary: 'Single-account response',
            value: { success: true, message: 'Operation completed successfully', data: { id: 104, login: 'al123456', password: 'generated-password' } },
          },
          batch: {
            summary: 'Batch response (indexed object)',
            value: { success: true, message: 'Operation completed successfully', data: { '0': { login: 'al123456', password: 'generated-password' }, '1': { login: 'gh654321', password: 'generated-password' } } },
          },
        },
      },
    },
  })
  @ApiBadRequestResponse({ description: 'The request shape or one of its fields is invalid.', schema: { example: { success: false, error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: ['name must be a string'] } } } })
  async createUser(@Body() createDto: CreateUserDto | CreateUsersDto) {
    return await this.user.createUser(createDto);
  }
}
