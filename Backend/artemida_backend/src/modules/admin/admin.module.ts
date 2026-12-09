import { AdminController } from "./admin.controller.js";
import { AdminService } from "./admin.service.js";
import { Module } from '@nestjs/common';

@Module({
    controllers: [AdminController],
    providers: [AdminService],
})
export class AdminModule{}