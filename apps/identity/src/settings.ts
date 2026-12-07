import {
  Controller,
  Get,
  Patch,
  Post,
  Delete,
  Req,
  Param,
  Body,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  parse,
  name,
  password,
  uuid,
  rows,
  write,
  transaction,
  fail,
  cookies,
  digest,
  type Sql,
} from '@papers/server';
import { Identity, hashPassword, verifyPassword } from './auth.js';

const avatar = z
  .string()
  .max(350000)
  .refine((value) => {
    if (value === '') return true;
    const match =
      /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) return false;
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > 256 * 1024 || bytes.toString('base64') !== match[2])
      return false;
    if (match[1] === 'png')
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    if (match[1] === 'jpeg')
      return (
        bytes.length >= 4 &&
        bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes[2] === 255 &&
        bytes.at(-2) === 255 &&
        bytes.at(-1) === 217
      );
    return (
      bytes.length >= 12 &&
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP' &&
      bytes.readUInt32LE(4) + 8 === bytes.length
    );
  }, '256KiB 이하의 PNG, JPEG, WebP 이미지를 사용해 주세요.');
const notifications = z
  .object({
    documentStatus: z.boolean(),
    reportArrival: z.boolean(),
    comments: z.boolean(),
  })
  .strict();
const profileFields = z
  .object({
    job: z.string().trim().max(120),
    bio: z.string().trim().max(1000),
    focus: z.string().trim().max(120),
    hours: z.string().trim().max(60),
    timezone: z.enum([
      'Asia/Seoul',
      'Asia/Tokyo',
      'America/Los_Angeles',
      'Europe/London',
      'UTC',
    ]),
    avatar,
    notifications,
  })
  .strict();
const profileDefaults = {
  job: '',
  bio: '',
  focus: '',
  hours: '09:00 – 18:00',
  timezone: 'Asia/Seoul' as const,
  avatar: '',
  notifications: { documentStatus: true, reportArrival: true, comments: true },
};
const report = z
  .object({
    enabled: z.boolean(),
    notify: z.boolean(),
    language: z.enum(['all', 'ko', 'en']),
  })
  .strict();
const spaceDefaults = {
  description: '',
  avatar: '',
  report: { enabled: false, notify: true, language: 'all' as const },
};
type Profile = z.infer<typeof profileFields>;
type Settings = {
  description: string;
  avatar: string;
  report: z.infer<typeof report>;
};
type SpaceRow = {
  id: string;
  company_id: string;
  name: string;
  color: string;
  game_id: string | null;
  settings_json: Settings | null;
};

@Controller('v1')
export class SettingsController {
  constructor(private readonly identity: Identity) {}
  @Get('account/profile') async profile(@Req() req: Request) {
    const user = await this.identity.require(req);
    return this.readProfile(this.identity.db, user.id);
  }
  private async readProfile(db: Sql, id: string) {
    const [user] = await rows<{
      id: string;
      name: string;
      profile_json: Profile | null;
    }>(db, 'SELECT id,name,profile_json FROM users WHERE id=?', [id]);
    if (!user) fail(404, 'ACCOUNT_NOT_FOUND', '계정을 찾을 수 없습니다.');
    return {
      id,
      name: user.name,
      ...profileDefaults,
      ...user.profile_json,
      notifications: {
        ...profileDefaults.notifications,
        ...user.profile_json?.notifications,
      },
    };
  }
  @Patch('account/profile') async updateProfile(
    @Req() req: Request,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const user = await this.identity.require(req);
    const b = parse(
      profileFields
        .partial()
        .extend({
          name: name.optional(),
          notifications: notifications.partial().optional(),
        })
        .strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      await rows(db, 'SELECT id FROM users WHERE id=? FOR UPDATE', [user.id]);
      await this.identity.require(req, db);
      const old = await this.readProfile(db, user.id);
      const { name: nextName, ...fields } = b;
      const { id: _id, name: _name, ...oldFields } = old;
      const next = {
        ...oldFields,
        ...fields,
        notifications: { ...old.notifications, ...b.notifications },
      };
      await write(db, 'UPDATE users SET name=?,profile_json=? WHERE id=?', [
        nextName ?? old.name,
        JSON.stringify(next),
        user.id,
      ]);
      return this.readProfile(db, user.id);
    });
  }
  @Post('account/password') async changePassword(
    @Req() req: Request,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const user = await this.identity.require(req);
    const b = parse(
      z
        .object({
          currentPassword: z.string().min(1).max(128),
          newPassword: password,
        })
        .strict(),
      input,
    );
    return this.identity.passwordAttempt(user.id, () =>
      transaction(this.identity.db, async (db) => {
        const [stored] = await rows<{ password_hash: string }>(
          db,
          'SELECT password_hash FROM users WHERE id=? FOR UPDATE',
          [user.id],
        );
        await this.identity.require(req, db);
        if (
          !stored ||
          !(await verifyPassword(b.currentPassword, stored.password_hash))
        )
          fail(
            400,
            'CURRENT_PASSWORD_INVALID',
            '현재 비밀번호가 올바르지 않습니다.',
          );
        if (b.currentPassword === b.newPassword)
          fail(
            400,
            'PASSWORD_UNCHANGED',
            '현재와 다른 비밀번호를 입력해 주세요.',
          );
        await write(db, 'UPDATE users SET password_hash=? WHERE id=?', [
          await hashPassword(b.newPassword),
          user.id,
        ]);
        await write(
          db,
          'DELETE FROM sessions WHERE user_id=? AND token_hash<>?',
          [user.id, digest(cookies(req).pb_session)],
        );
        return { ok: true };
      }),
    );
  }
  private async accessible(req: Request, id: string, db: Sql, admin = false) {
    parse(uuid, id);
    const [candidate] = await rows<{ company_id: string }>(
      admin ? this.identity.db : db,
      'SELECT company_id FROM spaces WHERE id=? AND deleted_at IS NULL',
      [id],
    );
    if (!candidate)
      fail(404, 'SPACE_NOT_FOUND', '스페이스를 찾을 수 없습니다.');
    // 회사 권한 변경과 설정 변경/삭제의 순서를 직렬화한다.
    if (admin)
      await rows(db, 'SELECT id FROM companies WHERE id=? FOR UPDATE', [
        candidate.company_id,
      ]);
    const user = await this.identity.membership(
      req,
      candidate.company_id,
      admin,
      db,
    );
    const [space] = await rows<SpaceRow>(
      db,
      'SELECT id,company_id,name,color,game_id,settings_json FROM spaces WHERE id=? AND deleted_at IS NULL' +
        (admin ? ' FOR UPDATE' : ''),
      [id],
    );
    if (!space) fail(404, 'SPACE_NOT_FOUND', '스페이스를 찾을 수 없습니다.');
    if (!user.isAdministrator && user.role !== 'admin') {
      const members = await rows(
        db,
        'SELECT user_id FROM space_memberships WHERE space_id=? AND user_id=?',
        [id, user.id],
      );
      if (!members.length)
        fail(404, 'SPACE_NOT_FOUND', '스페이스를 찾을 수 없습니다.');
    }
    return { space, role: user.isAdministrator ? 'admin' : user.role };
  }
  private output(space: SpaceRow, role: string) {
    return {
      id: space.id,
      companyId: space.company_id,
      name: space.name,
      color: space.color,
      gameId: space.game_id,
      role,
      ...spaceDefaults,
      ...space.settings_json,
      report: { ...spaceDefaults.report, ...space.settings_json?.report },
    };
  }
  @Get('spaces/:spaceId/settings') async settings(
    @Req() req: Request,
    @Param('spaceId') id: string,
  ) {
    const { space, role } = await this.accessible(req, id, this.identity.db);
    return this.output(space, role);
  }
  @Patch('spaces/:spaceId/settings') async updateSettings(
    @Req() req: Request,
    @Param('spaceId') id: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z
        .object({
          name: name.optional(),
          color: z
            .string()
            .regex(/^#[0-9a-fA-F]{6}$/)
            .optional(),
          gameId: z.string().trim().max(100).nullable().optional(),
          description: z.string().trim().max(1000).optional(),
          avatar: avatar.optional(),
          report: report.partial().optional(),
        })
        .strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      const { space, role } = await this.accessible(req, id, db, true);
      const current = this.output(space, role);
      const settings = {
        description: b.description ?? current.description,
        avatar: b.avatar ?? current.avatar,
        report: { ...current.report, ...b.report },
      };
      await write(
        db,
        'UPDATE spaces SET name=?,color=?,game_id=?,settings_json=? WHERE id=?',
        [
          b.name ?? space.name,
          b.color ?? space.color,
          b.gameId === undefined ? space.game_id : b.gameId,
          JSON.stringify(settings),
          id,
        ],
      );
      return { ...current, ...b, ...settings };
    });
  }
  @Delete('spaces/:spaceId') async remove(
    @Req() req: Request,
    @Param('spaceId') id: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(z.object({ confirmName: name }).strict(), input);
    return transaction(this.identity.db, async (db) => {
      const { space } = await this.accessible(req, id, db, true);
      if (b.confirmName !== space.name)
        fail(
          400,
          'NAME_CONFIRMATION_REQUIRED',
          '스페이스 이름을 정확히 입력해 주세요.',
        );
      await write(
        db,
        'UPDATE spaces SET deleted_at=UTC_TIMESTAMP(3) WHERE id=?',
        [id],
      );
      return { ok: true };
    });
  }
}
