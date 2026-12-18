import { ApiProperty } from '@nestjs/swagger';

export class ClassDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647, example: 1 })
  id!: number;

  @ApiProperty({ example: '2TP' })
  name!: string;
}

// Enables strict rejection of unsupported query parameters on GET /classes.
export class ClassesQueryDto {}
