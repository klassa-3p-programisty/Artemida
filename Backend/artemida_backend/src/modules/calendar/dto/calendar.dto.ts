import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import {
  CalendarEventType,
  CalendarEventVisibility,
} from '../../../generated/prisma/enums.js';

export const SHARED_VISIBILITIES = [
  CalendarEventVisibility.SCHOOL,
  CalendarEventVisibility.CLASS,
] as const;
export type SharedVisibility = (typeof SHARED_VISIBILITIES)[number];
export const MAX_CALENDAR_RANGE_DAYS = 366;
// Require seconds and an explicit offset; millisecond precision matches the database.
const TIMESTAMP =
  /^(?!0000)\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateCalendarEventDto {
  @ApiProperty({ maxLength: 160, minLength: 1, example: 'Mathematics exam' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 5000,
    example: 'Bring a calculator.',
  })
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsString()
  @MaxLength(5000)
  description?: string | null;

  @ApiProperty({
    format: 'date-time',
    example: '2026-12-15T09:00:00Z',
    description: 'ISO 8601 timestamp with seconds and Z or an explicit offset.',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(TIMESTAMP)
  startAt!: string;

  @ApiProperty({
    format: 'date-time',
    example: '2026-12-15T10:00:00Z',
    description: 'Exclusive end, strictly later than startAt.',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(TIMESTAMP)
  endAt!: string;

  @ApiPropertyOptional({
    default: false,
    description:
      'All-day boundaries must both be midnight UTC; endAt is exclusive.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  allDay?: boolean;

  @ApiProperty({
    enum: CalendarEventType,
    enumName: 'CalendarEventType',
    example: CalendarEventType.EXAM,
  })
  @IsEnum(CalendarEventType)
  type!: CalendarEventType;

  @ApiProperty({
    enum: SHARED_VISIBILITIES,
    enumName: 'CalendarEventVisibility',
    example: 'CLASS',
  })
  @IsIn(SHARED_VISIBILITIES)
  visibility!: SharedVisibility;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    minimum: 1,
    maximum: 2147483647,
    example: 1,
    description:
      'Required for CLASS; null or omitted for SCHOOL. Body IDs must be JSON numbers.',
  })
  @ValidateIf(
    (_object, value: unknown) => value !== undefined && value !== null,
  )
  @IsInt()
  @Min(1)
  @Max(2147483647)
  classId?: number | null;
}

// Missing fields are ignored; null still fails required-field validators.
export class UpdateCalendarEventDto extends PartialType(
  OmitType(CreateCalendarEventDto, ['allDay'] as const),
  { skipNullProperties: false },
) {
  // Creation defaults must not imply a reset when a PATCH omits this field.
  @ApiPropertyOptional({
    type: Boolean,
    description:
      'Omitted: retain the stored value. All-day boundaries must be midnight UTC with an exclusive end.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean()
  allDay?: boolean;
}

export class CalendarEventsQuery {
  @ApiProperty({
    format: 'date-time',
    example: '2026-12-01T00:00:00Z',
    description: 'Inclusive beginning. Required; maximum interval is 366 days.',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(TIMESTAMP)
  from!: string;

  @ApiProperty({
    format: 'date-time',
    example: '2027-01-01T00:00:00Z',
    description: 'Exclusive end. Required and strictly later than from.',
  })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(TIMESTAMP)
  to!: string;

  @ApiPropertyOptional({
    enum: CalendarEventType,
    enumName: 'CalendarEventType',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(CalendarEventType)
  type?: CalendarEventType;

  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 2147483647,
    description:
      'Returns only events for this accessible class, excluding school-wide events.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  classId?: number;
}

export class CalendarEventDto {
  @ApiProperty({ example: 42 }) id!: number;
  @ApiProperty({ example: 'Mathematics exam' }) title!: string;
  @ApiProperty({ type: String, nullable: true, example: 'Bring a calculator.' })
  description!: string | null;
  @ApiProperty({ format: 'date-time', example: '2026-12-15T09:00:00.000Z' })
  startAt!: string;
  @ApiProperty({ format: 'date-time', example: '2026-12-15T10:00:00.000Z' })
  endAt!: string;
  @ApiProperty({ example: false }) allDay!: boolean;
  @ApiProperty({ enum: CalendarEventType, enumName: 'CalendarEventType' })
  type!: CalendarEventType;
  @ApiProperty({
    enum: SHARED_VISIBILITIES,
    enumName: 'CalendarEventVisibility',
  })
  visibility!: SharedVisibility;
  @ApiProperty({ type: Number, nullable: true, example: 1 }) classId!:
    number | null;
  @ApiProperty({ example: 7 }) createdById!: number;
  @ApiProperty({ format: 'date-time', example: '2026-12-14T09:00:00.000Z' })
  createdAt!: string;
  @ApiProperty({ format: 'date-time', example: '2026-12-14T09:00:00.000Z' })
  updatedAt!: string;
}
