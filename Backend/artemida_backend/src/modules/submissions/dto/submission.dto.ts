import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  ArrayMaxSize,
  IsArray,
  IsString,
  MaxLength,
  Matches,
  IsUUID,
} from 'class-validator';
import {
  SubmissionStatus,
  GradeValue,
} from '../../../generated/prisma/enums.js';
import { optional, AttachmentDto } from '../../tasks/dto/task.dto.js';
import { files } from '../../files/file.validation.js';
export class SubmitDto {
  @ApiProperty({
    format: 'uuid',
    example: 'ca37ed0a-5ecf-45d0-9721-17d1c3509261',
    description: 'New UUID v4 per attempt. Reuse for identical retries only.',
  })
  @IsUUID('4')
  requestId: string;
  @ApiPropertyOptional({ maxLength: 20000, example: 'My solution' })
  @optional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(20000)
  content?: string;
  @ApiPropertyOptional({
    type: [String],
    maxItems: files,
    uniqueItems: true,
    example: ['8af47694-d174-440c-abc0-a125bad508b9'],
  })
  @optional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(files)
  @IsUUID('4', { each: true })
  fileIds?: string[];
}
export class ReceiptDto {
  @ApiProperty({ example: 1 }) submissionId: number;
  @ApiProperty({ example: 2 }) versionId: number;
  @ApiProperty({ example: 1 }) version: number;
}
export class FeedbackDto {
  @ApiProperty({ enum: GradeValue, nullable: true, example: 'G5_PLUS' })
  value: GradeValue | null;
  @ApiProperty({ type: Number, nullable: true, example: 9 }) points:
    number | null;
  @ApiProperty({ type: Number, nullable: true, example: 90 }) percentage:
    number | null;
  @ApiProperty({ type: String, nullable: true, example: 'Good work' }) comment:
    string | null;
}
export class VersionDto {
  @ApiProperty({ example: 2 }) id: number;
  @ApiProperty({ example: 1 }) version: number;
  @ApiProperty({ type: String, nullable: true, example: 'My solution' })
  content: string | null;
  @ApiProperty({ format: 'date-time', example: '2026-12-01T10:00:00Z' })
  submittedAt: string;
  @ApiProperty({ enum: SubmissionStatus, example: 'PENDING' })
  status: SubmissionStatus;
  @ApiProperty({ type: [AttachmentDto] }) files: AttachmentDto[];
  @ApiProperty({ type: [FeedbackDto] }) feedback: FeedbackDto[];
}
export class SubmissionDto {
  @ApiProperty({ example: 1 }) id: number;
  @ApiProperty({ example: 3 }) assignmentId: number;
  @ApiProperty({
    example: false,
    description:
      'Permission only. Deadline and lifecycle always take precedence.',
  })
  resubmissionAllowed: boolean;
  @ApiProperty({ type: [VersionDto] }) versions: VersionDto[];
}
