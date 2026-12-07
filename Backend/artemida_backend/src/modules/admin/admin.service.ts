import { PrismaService } from '../../prismaORM/prisma.service.js';
import { Injectable } from '@nestjs/common';
import { PasswordResetStatus, AuditAction } from '../../generated/prisma/enums.js'; 
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ProcessPasswordResetDto } from './dto/process-password-reset.dto.js';
import { UserService } from '../users/user.service.js';
import bcrypt from 'bcrypt';


@Injectable()
export class AdminService{
    constructor(
        private readonly prisma: PrismaService,
        private readonly userService: UserService,
    ) {}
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
       });

       if (!request){
        throw new NotFoundException('Request not found');
       }

       if(request.status !== PasswordResetStatus.PENDING){
        throw new BadRequestException('Request is already processed');
       }

       const [updated] = await this.prisma.$transaction([
        this.prisma.passwordResetRequest.update({
            where: { id: requestId },
            data: {
                status: dto.status,
                adminId,
                adminComment: dto.adminComment,
                processedAt: new Date(),
            },
        }),
        this.prisma.auditLog.create({
            data: {
                actorId: adminId,
                action: AuditAction.UPDATE,
                entityType: 'PasswordResetRequest',
                entityId: String(requestId),
                details: {
                    decision: dto.status,
                    targetUserId: request.userId,
                },
            },
        }),
    ]);

    return updated;
    }

    async completePasswordReset(requestId: number, adminId: number){
        const request = await this.prisma.passwordResetRequest.findUnique({
            where: { id: requestId },
        });

        if (!request){
            throw new NotFoundException('Request not found');
        }

        if (request.status !== PasswordResetStatus.APPROVED){
            throw new BadRequestException('Request must be Approved first');
        }

        const user = await this.prisma.user.findUnique({
            where: { id: request.userId },
        });

        if (!user) {
            throw new NotFoundException('User not found');
        }
''
        const word = 'govnooslinoe'
        const temporaryPassword = this.userService.generatePassword(12, word);
        const passwordHash = await bcrypt.hash(temporaryPassword, 10);

        await this.prisma.$transaction([
            this.prisma.user.update({
                where: { id: user.id },
                data: { passwordHash, mustChangePassword: true },
            }),
            this.prisma.passwordResetRequest.update({
                where: { id: requestId },
                data: {
                    status: PasswordResetStatus.COMPLETED,
                    adminId,
                    completedAt: new Date(),
                },
            }),
            this.prisma.auditLog.create({
                data: {
                    actorId: adminId,
                    action: AuditAction.PASSWORD_RESET,
                    entityType: 'PasswordResetRequest',
                    entityId: String(requestId),
                    details: {
                        targetUserId: user.id,
                        targetLogin: user.login,
                    },
                },
            }),
        ]);
        return { temporaryPassword };
    }
}