import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator'
import { PasswordResetStatus } from '../../../generated/prisma/enums.js'


export class ProcessPasswordResetDto {
    @IsEnum(PasswordResetStatus)
    status: PasswordResetStatus;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    adminComment?: string;
}