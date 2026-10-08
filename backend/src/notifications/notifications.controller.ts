import { Controller, Delete, Get, Param, Patch, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { NotificationResponse } from './notification.types';
import { NotificationsService } from './notifications.service';

@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('stream')
  stream(@CurrentUser() user: AuthUser, @Res() res: Response) {
    res.setHeader('content-type', 'text/event-stream');
    res.setHeader('cache-control', 'no-cache, no-transform');
    res.setHeader('connection', 'keep-alive');
    res.setHeader('x-accel-buffering', 'no');
    res.setHeader('x-keep-alive', 'timeout=3600');
    res.flushHeaders();

    res.write(': connected\n\n');

    const stream = this.notificationsService.subscribe(user.id);
    stream.pipe(res);

    const pingInterval = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 25_000);

    res.on('close', () => {
      clearInterval(pingInterval);
      stream.destroy();
    });
  }

  @Get()
  async list(@CurrentUser() user: AuthUser): Promise<NotificationResponse[]> {
    return this.notificationsService.listForUser(user);
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: AuthUser): Promise<{ count: number }> {
    const count = await this.notificationsService.getUnreadCount(user);
    return { count };
  }

  @Patch(':id/read')
  async markRead(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.notificationsService.markRead(user, id);
  }

  @Patch('mark-all-read')
  async markAllRead(@CurrentUser() user: AuthUser): Promise<void> {
    await this.notificationsService.markAllRead(user);
  }

  @Delete(':id')
  async deleteNotification(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    await this.notificationsService.deleteNotification(user, id);
  }

  @Delete()
  async deleteAllNotifications(@CurrentUser() user: AuthUser): Promise<void> {
    await this.notificationsService.deleteAllNotifications(user);
  }
}
