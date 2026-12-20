import {
  Controller,
  Post,
  Get,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  Param,
  Body,
  ParseUUIDPipe,
  StreamableFile,
  Header,
  UsePipes,
  ValidationPipe,
  applyDecorators,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiCookieAuth,
  ApiBody,
  ApiConsumes,
  ApiProduces,
  ApiProperty,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';
import { IsInt, Min, Max, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Role } from '../../generated/prisma/enums.js';
import { FilesService } from './files.service.js';
import { fileSize, files, type Upload } from './file.validation.js';
class TargetDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : NaN,
  )
  @IsInt()
  @Min(1)
  @Max(2147483647)
  assignmentId?: number;
}
class FileDto {
  @ApiProperty({
    format: 'uuid',
    example: 'ca37ed0a-5ecf-45d0-9721-17d1c3509261',
  })
  id: string;
  @ApiProperty({ example: 'essay.txt' }) fileName: string;
  @ApiProperty({ example: 'text/plain' }) fileType: string;
  @ApiProperty({ example: 512 }) fileSize: number;
}
class UploadResponseDto {
  @ApiProperty({ example: true }) success: boolean;
  @ApiProperty({ type: [FileDto] }) data: FileDto[];
  @ApiProperty({ example: 'Operation completed successfully' }) message: string;
}
function failure(status: number, description: string, code = 'HTTP_' + status) {
  return ApiResponse({
    status,
    description,
    schema: {
      type: 'object',
      required: ['success', 'error'],
      properties: {
        success: { type: 'boolean', enum: [false] },
        error: {
          type: 'object',
          required: ['code', 'message', 'details'],
          properties: {
            code: { type: 'string' },
            message: { type: 'string' },
            details: { type: 'array', items: { type: 'string' } },
          },
        },
      },
      example: {
        success: false,
        error: { code, message: description, details: [] },
      },
    },
  });
}
@Controller('files')
@ApiTags('Files')
@ApiCookieAuth('sessionCookie')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.TEACHER, Role.STUDENT)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
@applyDecorators(
  failure(400, 'Malformed ID or upload'),
  failure(401, 'Unauthorized', 'AUTHENTICATION_ERROR'),
  failure(403, 'Forbidden', 'AUTHORIZATION_ERROR'),
  failure(404, 'Not found'),
  failure(503, 'Internal server error', 'INTERNAL_SERVER_ERROR'),
  failure(500, 'Internal server error', 'INTERNAL_SERVER_ERROR'),
)
export class FilesController {
  constructor(private readonly service: FilesService) {}
  @Post()
  @UseInterceptors(
    FilesInterceptor('files', files, {
      limits: { files, fileSize, fields: 1, fieldSize: 32 },
    }),
  )
  @ApiOperation({
    summary: 'Upload private files as active student or teacher',
    description:
      'PDF, DOCX, XLS, XLSX, TXT, TEXT, PNG, JPEG, JPG. Maximum ' +
      files +
      ' files, ' +
      fileSize +
      ' bytes each. Only teachers can bind to an owned, unexpired draft or published task. Otherwise keep returned IDs for submission.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files'],
      properties: {
        files: {
          type: 'array',
          minItems: 1,
          maxItems: files,
          items: { type: 'string', format: 'binary' },
        },
        assignmentId: {
          type: 'integer',
          minimum: 1,
          maximum: 2147483647,
          example: 1,
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    type: UploadResponseDto,
    description: 'Stored atomically',
  })
  @failure(413, 'File too large')
  @failure(415, 'Unsupported media type')
  @failure(422, 'File content does not match type')
  upload(
    @CurrentUser('id') user: number,
    @UploadedFiles() batch: Upload[],
    @Body() target: TargetDto,
  ) {
    return this.service.upload(user, batch, target.assignmentId);
  }
  @Get(':id/download')
  @ApiOperation({
    summary: 'Download an authorized attachment',
    description:
      'Active students and teachers only. Unbound files require ownership. Task files require task access. Homework files require membership or ownership of the teaching context. Content-Type matches validated MIME.',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    example: 'ca37ed0a-5ecf-45d0-9721-17d1c3509261',
  })
  @ApiProduces(
    'application/octet-stream',
    'text/plain',
    'image/png',
    'image/jpeg',
    'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiResponse({
    status: 200,
    description: 'Private binary attachment',
    headers: {
      'Content-Disposition': {
        schema: { type: 'string', example: 'attachment; filename="essay.txt"' },
      },
    },
    schema: { type: 'string', format: 'binary' },
  })
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async download(
    @CurrentUser('id') user: number,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
  ) {
    const file = await this.service.download(user, id);
    return new StreamableFile(Buffer.from(file.content), {
      type: file.fileType,
      length: file.fileSize,
      disposition:
        "attachment; filename*=UTF-8''" +
        encodeURIComponent(file.fileName).replaceAll("'", '%27'),
    });
  }
}
