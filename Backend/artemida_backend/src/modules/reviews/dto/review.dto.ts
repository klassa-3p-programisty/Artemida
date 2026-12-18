import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  Min,
  Max,
  IsString,
  MaxLength,
  Matches,
} from 'class-validator';
import {
  GradeValue,
  SubmissionStatus,
} from '../../../generated/prisma/enums.js';
import { positiveId, optional } from '../../tasks/dto/task.dto.js';
export class CorrectionDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: 2147483647,
    example: 2,
    description: 'Current version ID from the queue, not its sequence number.',
  })
  @positiveId()
  versionId: number;
  @ApiPropertyOptional({ example: 'Explain the second step', maxLength: 4000 })
  @optional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(4000)
  comment?: string;
}
export class ReviewDto extends CorrectionDto {
  @ApiProperty({
    enum: GradeValue,
    example: 'G5_PLUS',
    description: 'G1 through G6. PLUS and MINUS modifiers follow GradeValue.',
  })
  @IsEnum(GradeValue)
  value: GradeValue;
  @ApiPropertyOptional({ minimum: 0, maximum: 2147483647, example: 9.5 })
  @optional()
  @IsNumber()
  @Min(0)
  @Max(2147483647)
  points?: number;
  @ApiPropertyOptional({ minimum: 0, maximum: 100, example: 95 })
  @optional()
  @IsNumber()
  @Min(0)
  @Max(100)
  percentage?: number;
  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: 2147483647,
    example: 4,
    description:
      'Required only when replacing an existing review. Use the historyId from the previous receipt.',
  })
  @optional()
  @positiveId()
  expectedHistoryId?: number;
}
export class QueueItemDto {
  @ApiProperty({ example: 1 }) submissionId: number;
  @ApiProperty({ example: 2 }) versionId: number;
  @ApiProperty({ example: 1 }) version: number;
  @ApiProperty({ example: 3 }) assignmentId: number;
  @ApiProperty({ example: 'Exercise' }) title: string;
  @ApiProperty({ example: 'Jane Doe' }) student: string;
  @ApiProperty({ format: 'date-time', example: '2026-12-01T10:00:00Z' })
  submittedAt: string;
  @ApiProperty({ enum: ['PENDING', 'IN_REVIEW'], example: 'PENDING' })
  status: SubmissionStatus;
}
export class QueueDto {
  @ApiProperty({ type: [QueueItemDto] }) items: QueueItemDto[];
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
  @ApiProperty({ example: 1 }) total: number;
}
export class ReviewReceiptDto {
  @ApiProperty({ example: 2 }) versionId: number;
  @ApiProperty({ example: 1 }) gradeId: number;
  @ApiProperty({ example: 4 }) historyId: number;
  @ApiProperty({ enum: ['REVIEWED', 'RETURNED'], example: 'REVIEWED' })
  status: SubmissionStatus;
}
