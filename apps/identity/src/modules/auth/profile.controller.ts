import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  identityProfileSchema,
  updateProfileRequestSchema,
} from '@papers/schemas';
import { rows, write, type Sql } from '@papers/server';
import { AuthService } from './auth.service.js';
import { request } from './auth.controller.js';
import type { UserRow } from './auth.repository.js';
@Controller('v2/me/profile')
export class ProfileController {
  constructor(private readonly auth: AuthService) {}
  private async read(
    db: Sql,
    user: Pick<UserRow, 'id' | 'name' | 'created_at'>,
  ) {
    const [row] = await rows<{
      display_name: string;
      contact_email: string | null;
      intro: string;
      updated_at: string;
    }>(
      db,
      'SELECT display_name,contact_email,intro,updated_at FROM user_profile WHERE user_id=?',
      [user.id],
    );
    const value = row ?? {
      display_name: user.name,
      contact_email: null,
      intro: '',
      updated_at: user.created_at,
    };
    return identityProfileSchema.parse({
      ...value,
      updated_at: new Date(
        value.updated_at.replace(' ', 'T') + 'Z',
      ).toISOString(),
    });
  }
  @Get() async get(@Req() req: Request) {
    const { row } = await this.auth.principal(req);
    return this.read(this.auth.repository.db, row);
  }
  @Patch() async patch(@Req() req: Request, @Body() body: unknown) {
    const patch = request(updateProfileRequestSchema, body);
    return this.auth.updateSettings(req, async (db, currentUser) => {
      const current = await this.read(db, currentUser);
      if (!Object.keys(patch).length) return current;
      const next = { ...current, ...patch };
      await write(
        db,
        'INSERT INTO user_profile(user_id,display_name,contact_email,intro) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE display_name=VALUES(display_name),contact_email=VALUES(contact_email),intro=VALUES(intro)',
        [currentUser.id, next.display_name, next.contact_email, next.intro],
      );
      return this.read(db, currentUser);
    });
  }
}
