import { ApiProperty } from "@nestjs/swagger";
import { CreateUserDto } from "./create-user.dto.js";


export class CreateUsersDto{
    @ApiProperty({ type: () => [CreateUserDto], description: 'Accounts to create in one request. Each item uses the same fields as the single-account request.' })
    users: Array<CreateUserDto>
}
