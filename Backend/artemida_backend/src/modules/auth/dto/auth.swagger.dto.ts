import { ApiProperty } from '@nestjs/swagger';
import { Role, UserStatus } from '../../../generated/prisma/enums.js';

export class AuthUserDto {
  @ApiProperty({ example: 104, description: 'Unique user ID.' })
  id!: number;

  @ApiProperty({ enum: Object.values(Role), example: Role.STUDENT, description: 'The user role used by the API to choose permissions and dashboard data.' })
  role!: Role;

  @ApiProperty({ enum: Object.values(UserStatus), example: UserStatus.ACTIVE, description: 'Current account status.' })
  status!: UserStatus;

  @ApiProperty({ example: 'Ada', description: 'First name.' })
  name!: string;

  @ApiProperty({ example: 'Lovelace', description: 'Last name.' })
  surname!: string;

  @ApiProperty({ example: 'Mathematics student', nullable: true, description: 'Profile description; may be null.' })
  description!: string | null;

  @ApiProperty({ example: 'https://example.com/avatar.png', nullable: true, description: 'Profile image URL; may be null.' })
  profileImageUrl!: string | null;

  @ApiProperty({ example: 'ada@example.com', nullable: true, description: 'Email address; may be null.' })
  email!: string | null;

  @ApiProperty({ example: 'al123456', description: 'Login used to sign in.' })
  login!: string;

  @ApiProperty({ example: true, description: 'When true, the user must change the generated password.' })
  mustChangePassword!: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-28T10:00:00.000Z', description: 'Account creation time.' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-28T10:00:00.000Z', description: 'Last account update time.' })
  updatedAt!: Date;
}

export class AuthSessionDataDto {
  @ApiProperty({ type: () => AuthUserDto, description: 'Authenticated user profile. Password hash is never returned.' })
  user!: AuthUserDto;

  @ApiProperty({ enum: Object.values(Role), example: Role.STUDENT, description: 'Convenience copy of `user.role`.' })
  role!: Role;

  @ApiProperty({ example: true, description: 'Convenience copy of `user.mustChangePassword`.' })
  mustChangePassword!: boolean;
}

export class CreateUserCredentialsDto {
  @ApiProperty({ example: 'al123456', description: 'Generated login. Give this to the user.' })
  login!: string;

  @ApiProperty({ example: 'generated-password', description: 'Generated initial password. Store or deliver it securely; it is returned only during account creation.' })
  password!: string;
}

export class CreatedUserDto extends CreateUserCredentialsDto {
  @ApiProperty({ example: 104, description: 'ID of the created account.' })
  id!: number;
}
