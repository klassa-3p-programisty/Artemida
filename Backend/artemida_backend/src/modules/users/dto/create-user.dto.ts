import { ApiProperty } from "@nestjs/swagger";
import { Role } from "../../../generated/prisma/enums.js"
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateUserDto{

    @ApiProperty({ enum: Role, required: false, example: Role.STUDENT, description: 'Account role. Defaults to STUDENT when omitted.' })
    @IsOptional()
    @IsEnum(Role)
    role: Role

    @ApiProperty({ example: 'Ada', description: 'First name.' })
    @IsString()
    name: string

    @ApiProperty({ example: 'Lovelace', description: 'Last name.' })
    @IsString()
    surname: string
    
    @ApiProperty({ example: 3, required: false, description: 'Optional class ID. The current create endpoint accepts this field but does not assign the user to a class.' })
    @IsOptional()
    @IsNumber()
    classId?: number

}
