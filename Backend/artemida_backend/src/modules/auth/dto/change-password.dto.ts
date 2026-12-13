import { IsString, MinLength} from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsString()
  @MinLength(1) //длина в соотсветствии с размером моего пениса, и login.dto
  newPassword: string;
  
  @IsString()
  confirmPassword: string;
}   