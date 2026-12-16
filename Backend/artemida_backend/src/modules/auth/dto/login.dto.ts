import { IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'al123456', description: 'Login generated when the account was created.' })
  @IsString()
  login: string;

  @ApiProperty({ example: 'your-password', minLength: 1, description: 'Account password.' })
  @IsString()
  @MinLength(1)
  password: string;
}
