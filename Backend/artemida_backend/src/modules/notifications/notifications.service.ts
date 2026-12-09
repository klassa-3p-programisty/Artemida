import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prismaORM/prisma.service.js';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  getNotifications(userId: number) {
    return this.prisma.notification.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markAsRead(userId: number, id: number) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId, deletedAt: null },
      data: { isRead: true, readAt: new Date() },
    });

    if (result.count === 0) throw new NotFoundException('Notification not found');

    return { id, isRead: true };
  }

  async archiveNotification(userId: number, id: number) {
    const result = await this.prisma.notification.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    if (result.count === 0) throw new NotFoundException('Notification not found');

    return { id, archived: true };
  }

  async archiveAllNotifications(userId: number) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });

    return { archivedCount: result.count };
  }
}
