import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '../../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  LookupAuthAndErrors,
  LookupResponse,
} from '../teaching/lookup.swagger.js';
import { ClassDto, ClassesQueryDto } from './dto/class.dto.js';
import { ClassesService } from './classes.service.js';

@Controller('classes')
@ApiTags('Classes')
@LookupAuthAndErrors()
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.TEACHER, Role.STUDENT)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class ClassesController {
  constructor(private readonly service: ClassesService) {}

  @Get()
  @ApiOperation({
    summary: 'List authorized classes',
    description:
      'Session cookie required. ADMIN: all non-deleted classes in this single-school deployment. TEACHER: classes with active own teacher-class-subject assignments. STUDENT: current non-deleted class membership. Missing profiles or assignments yield an empty array. No query filters. Administrative CRUD is outside BE-012.',
  })
  @LookupResponse(ClassDto, { id: 1, name: '2TP' })
  list(
    @CurrentUser('id') userId: number,
    @Query() _query: ClassesQueryDto,
  ): Promise<ClassDto[]> {
    return this.service.list(userId);
  }
}
