import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  Min,
  Max,
  IsIn,
  Matches,
  IsString,
  MaxLength,
  IsISO8601,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { applyDecorators } from '@nestjs/common';
import { AssignmentStatus } from '../../../generated/prisma/enums.js';
export const optional = () =>
  ValidateIf((_, value: unknown) => value !== undefined);
export const positiveId = () =>
  applyDecorators(IsInt(), Min(1), Max(2147483647));
export const queryId = () =>
  applyDecorators(
    positiveId(),
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' && /^[1-9]\d*$/.test(value)
        ? Number(value)
        : NaN,
    ),
  );
const id = {
  type: 'integer',
  example: 1,
  minimum: 1,
  maximum: 2147483647,
} as const;
export class IdDto {
  @ApiProperty(id) @queryId() id: number;
}
export class PageQueryDto {
  @ApiPropertyOptional({ ...id, maximum: 100000, default: 1 })
  @optional()
  @queryId()
  @Max(100000)
  page?: number;
  @ApiPropertyOptional({ ...id, maximum: 100, default: 20 })
  @optional()
  @queryId()
  @Max(100)
  limit?: number;
}
export class TasksQueryDto extends PageQueryDto {
  @ApiPropertyOptional(id) @optional() @queryId() classId?: number;
  @ApiPropertyOptional(id) @optional() @queryId() subjectId?: number;
  @ApiPropertyOptional({ enum: AssignmentStatus })
  @optional()
  @IsEnum(AssignmentStatus)
  status?: AssignmentStatus;
}
export class CreateTaskDto {
  @ApiProperty(id) @positiveId() classId: number;
  @ApiProperty(id) @positiveId() subjectId: number;
  @ApiProperty({ example: 'Quadratic equations', maxLength: 200, minLength: 1 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  title: string;
  @ApiPropertyOptional({ example: 'Solve exercise 2', maxLength: 10000 })
  @optional()
  @IsString()
  @MaxLength(10000)
  description?: string;
  @ApiProperty({
    format: 'date-time',
    example: '2030-01-01T10:00:00Z',
    description:
      'Future time with explicit timezone, up to three fractional digits',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^[1-9]\d{3}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?(Z|[+-]\d\d:\d\d)$/)
  deadline: string;
  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED'], default: 'DRAFT' })
  @optional()
  @IsIn(['DRAFT', 'PUBLISHED'])
  status?: 'DRAFT' | 'PUBLISHED';
}
export class UpdateTaskDto extends PartialType(
  PickType(CreateTaskDto, [
    'title',
    'description',
    'deadline',
    'status',
  ] as const),
  { skipNullProperties: false },
) {}
export class AttachmentDto {
  @ApiProperty({ example: '8af47694-d174-440c-abc0-a125bad508b9' }) id: string;
  @ApiProperty({ example: 'lesson.pdf' }) fileName: string;
  @ApiProperty({ example: 'application/pdf' }) fileType: string;
  @ApiProperty({ example: 246 }) fileSize: number;
}
export class TaskDto extends PickType(CreateTaskDto, [
  'classId',
  'subjectId',
  'title',
  'deadline',
] as const) {
  @ApiProperty(id) id: number;
  @ApiProperty({ type: String, nullable: true, example: 'Solve exercise 2' })
  description: string | null;
  @ApiProperty({ enum: AssignmentStatus, example: 'PUBLISHED' })
  status: AssignmentStatus;
  @ApiProperty({ type: [AttachmentDto] }) attachments: AttachmentDto[];
}
export class TaskPageDto {
  @ApiProperty({ type: [TaskDto] }) items: TaskDto[];
  @ApiProperty({ example: 1 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
}
