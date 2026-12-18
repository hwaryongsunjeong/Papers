import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  defaultNotificationPreferences,
  notificationPreferencesSchema,
} from '@papers/schemas';
import { rows, write } from '@papers/server';
import { AuthService } from './auth.service.js';
import { request } from './auth.controller.js';
@Controller('v2/me/notification-preferences')
export class NotificationPreferencesController {
  constructor(private readonly auth: AuthService) {}
  @Get() async get(@Req() req: Request) {
    const { user } = await this.auth.principal(req);
    const [row] = await rows<{
      comments: number;
      review: number;
      summary: number;
    }>(
      this.auth.repository.db,
      'SELECT comments,review,summary FROM notification_preference WHERE user_id=?',
      [user.id],
    );
    return notificationPreferencesSchema.parse(
      row
        ? {
            comments: !!row.comments,
            review: !!row.review,
            summary: !!row.summary,
          }
        : defaultNotificationPreferences,
    );
  }
  @Put() async put(@Req() req: Request, @Body() body: unknown) {
    const value = request(notificationPreferencesSchema, body);
    return this.auth.updateSettings(req, async (db, user) => {
      await write(
        db,
        'INSERT INTO notification_preference(user_id,comments,review,summary) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE comments=VALUES(comments),review=VALUES(review),summary=VALUES(summary)',
        [user.id, value.comments, value.review, value.summary],
      );
      return value;
    });
  }
}
