import { Body, Controller, Get, Param, Patch, ParseIntPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import { AdminService } from './admin.service.js';
import { ProcessPasswordResetDto } from './dto/process-password-reset.dto.js';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';


@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(AuthGuard)
@UseGuards(RolesGuard)

export class AdminController{
    constructor(private readonly adminService: AdminService) {}

    @Get('get-password-recovery-list')
    @Roles(Role.ADMIN)
    @ApiOperation({ summary: 'Password recovery requests list (ADMIN only)'})
    async getPasswordRecoveryList(){
        return this.adminService.getPasswordRecoveryList();
    }

    @Patch('password-recovery-requests/:id')
    @Roles(Role.ADMIN)
    @ApiOperation({ summary: 'Accept or decline request'})
    processPasswordReset(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Body() dto: ProcessPasswordResetDto,
    ) {
        return this.adminService.processPasswordReset(id, req.user.id, dto);
    }

    @Post('password-recovery-requests/:id/complete')
    @Roles(Role.ADMIN)
    @ApiOperation({ summary: 'Reset password with accepted request' })
    completePasswordReset(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
    return this.adminService.completePasswordReset(id, req.user.id);
    }
}