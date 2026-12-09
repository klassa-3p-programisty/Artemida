import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty} from 'class-validator';

export class PasswordRecoveryDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    login: string;
}