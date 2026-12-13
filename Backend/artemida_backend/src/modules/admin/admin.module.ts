import { UserModule } from "../users/user.module.js";
import { AdminController } from "./admin.controller.js";
import { AdminService } from "./admin.service.js";
import { Module } from '@nestjs/common';
import { PrismaModule } from "../../prismaORM/prisma.module.js";


@Module({
    imports: [UserModule, PrismaModule],
    controllers: [AdminController],
    providers: [AdminService],
})
export class AdminModule{}