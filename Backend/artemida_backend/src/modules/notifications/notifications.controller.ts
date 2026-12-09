import { Controller, Get, Param, ParseIntPipe, Patch, UseGuards } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { CurrentUser } from '../auth/decorators/user.decorator.js';
import { NotificationsService } from './notifications.service.js';

@UseGuards(AuthGuard)
@Controller('notifications')
@ApiTags('Notifications')
@ApiCookieAuth('sessionCookie')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Get the current user notifications' })
  @ApiOkResponse({ description: 'Active notifications for the signed-in user, newest first.' })
  @ApiUnauthorizedResponse({ description: 'The session is missing or expired.' })
  getNotifications(@CurrentUser('id') userId: number) {
    return this.notificationsService.getNotifications(userId);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  @ApiOkResponse({ description: 'The notification read status has been saved.' })
  @ApiUnauthorizedResponse({ description: 'The session is missing or expired.' })
  markAsRead(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.notificationsService.markAsRead(userId, id);
  }

  @Patch('archive')
  @ApiOperation({ summary: 'Archive all active notifications for the current user' })
  @ApiOkResponse({ description: 'The number of archived notifications.' })
  @ApiUnauthorizedResponse({ description: 'The session is missing or expired.' })
  archiveAll(@CurrentUser('id') userId: number) {
    return this.notificationsService.archiveAllNotifications(userId);
  }

  @Patch(':id/archive')
  @ApiOperation({ summary: 'Archive one notification' })
  @ApiOkResponse({ description: 'The notification was archived and remains in the database.' })
  @ApiUnauthorizedResponse({ description: 'The session is missing or expired.' })
  archiveOne(@CurrentUser('id') userId: number, @Param('id', ParseIntPipe) id: number) {
    return this.notificationsService.archiveNotification(userId, id);
  }
}
