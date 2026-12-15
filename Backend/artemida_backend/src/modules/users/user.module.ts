import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prismaORM/prisma.module.js';
import { UserService } from './user.service.js';
import { UserController } from './user.controller.js';

@Module({
    providers: [UserService],
    exports: [UserService],
    imports: [PrismaModule],
    controllers: [UserController],
})

export class UserModule{

}