import { PrismaService } from '../../prismaORM/prisma.service.js';
import { Injectable } from '@nestjs/common';
import { PasswordResetStatus } from '../../generated/prisma/enums.js'; 
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProcessPasswordResetDto } from './dto/process-password-reset.dto.js';

@Injectable()
export class AdminService{
    constructor(private readonly prisma: PrismaService) {}
    async getPasswordRecoveryList(status?: PasswordResetStatus){
        return this.prisma.passwordResetRequest.findMany({
            where: { status },
            include: {
                user: { select: { id: true, name: true, surname: true, login: true}},
            },
            orderBy: { createdAt: 'desc' },
        });
    }
    async processPasswordReset(requestId: number, adminId: number, dto: ProcessPasswordResetDto){
       const allowed: PasswordResetStatus[] = [
        PasswordResetStatus.APPROVED,
        PasswordResetStatus.REJECTED,
       ];

       if (!allowed.includes(dto.status)) {
        throw new BadRequestException('Status must be Approved or Rejected')
       }

       const request = await this.prisma.passwordResetRequest.findUnique({
        where: { id: requestId },
       })

       if (!request){
        throw new NotFoundException('Request not found');
       }

       if(request.status !== PasswordResetStatus.PENDING){
        throw new BadRequestException('Request is already processed');
       }

       return this.prisma.passwordResetRequest.update({
        where: { id: requestId },
        data: {
            status: dto.status,
            adminId,
            adminComment: dto.adminComment,
            processedAt: new Date(),
        },
       });
    }
}