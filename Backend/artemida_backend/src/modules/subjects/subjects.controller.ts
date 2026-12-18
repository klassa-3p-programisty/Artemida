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
import { SubjectDto, SubjectsQueryDto } from './dto/subject.dto.js';
import { SubjectsService } from './subjects.service.js';

@Controller('subjects')
@ApiTags('Subjects')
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
export class SubjectsController {
  constructor(private readonly service: SubjectsService) {}

  @Get()
  @ApiOperation({
    summary: 'List authorized subjects, optionally within a class',
    description:
      'Session cookie required. ADMIN: all non-deleted subjects, or active contexts in the selected class. TEACHER: only own active assignments; classId restricts the SAME assignment, never a cross-product of separate class/subject memberships. STUDENT: subjects in the current class with active teaching contexts. No private teacher data is returned. Empty scope yields []; inaccessible, missing or deleted selected classes yield identical 404. Unknown parameters are rejected. Administrative CRUD is outside BE-012.',
  })
  @LookupResponse(SubjectDto, { id: 1, name: 'Mathematics' })
  list(
    @CurrentUser('id') userId: number,
    @Query() query: SubjectsQueryDto,
  ): Promise<SubjectDto[]> {
    return this.service.list(userId, query);
  }
}
