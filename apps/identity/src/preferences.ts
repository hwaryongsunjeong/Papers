import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  parse,
  uuid,
  rows,
  write,
  transaction,
  fail,
  type Principal,
} from '@papers/server';
import { Identity } from './auth.js';
const entry = z
  .object({ spaceId: uuid, id: uuid, kind: z.enum(['templates', 'blocks']) })
  .strict();
export const preferenceFields = z
  .object({
    pinnedSpaces: z.array(uuid).max(100),
    favorites: z.array(entry).max(500),
    recent: z.array(entry).max(50),
    compact: z.boolean().nullable(),
  })
  .strict();
const defaults = { pinnedSpaces: [], favorites: [], recent: [], compact: null };
type Preferences = z.infer<typeof preferenceFields>;
@Controller('v1/account/preferences')
export class PreferencesController {
  constructor(private readonly identity: Identity) {}
  @Get() async read(@Req() req: Request) {
    const user = await this.identity.require(req);
    const [record] = await rows<{
      preferences_json: Preferences;
      version: number;
    }>(
      this.identity.db,
      'SELECT preferences_json,version FROM user_preferences WHERE user_id=?',
      [user.id],
    );
    const spaces = await this.allowedSpaces(user.id);
    return filterPreferences(
      {
        ...defaults,
        ...record?.preferences_json,
        version: record?.version ?? 0,
      },
      new Set(spaces.map((s) => s.id)),
    );
  }
  private allowedSpaces(userId: string) {
    return rows<Principal['spaces'][number]>(
      this.identity.db,
      "SELECT s.id FROM spaces s JOIN memberships m ON m.company_id=s.company_id WHERE m.user_id=? AND m.status='active' AND s.deleted_at IS NULL AND (m.is_administrator=TRUE OR EXISTS(SELECT 1 FROM space_memberships sm WHERE sm.space_id=s.id AND sm.user_id=m.user_id))",
      [userId],
    );
  }
  @Patch() async patch(@Req() req: Request, @Body() input: unknown) {
    await this.identity.mutation(req);
    const user = await this.identity.require(req);
    const body = parse(
      preferenceFields
        .partial()
        .extend({ version: z.number().int().nonnegative() })
        .strict(),
      input,
    );
    // Validate the space scope for every reference. Catalog content is always
    // re-authorized by Document when dereferenced; an opaque preference ID
    // never grants access to its target.
    const spaces = await this.allowedSpaces(user.id);
    const allowed = new Set(spaces.map((s) => s.id));
    const ids = [
      ...(body.pinnedSpaces ?? []),
      ...(body.favorites ?? []).map((e) => e.spaceId),
      ...(body.recent ?? []).map((e) => e.spaceId),
    ];
    if (ids.some((id) => !allowed.has(id)))
      fail(404, 'SPACE_NOT_FOUND', '접근할 수 없는 스페이스 설정입니다.');
    return transaction(this.identity.db, async (db) => {
      // Lock the owner row as the first preferences record may not exist yet.
      await rows(db, 'SELECT id FROM users WHERE id=? FOR UPDATE', [user.id]);
      const [record] = await rows<{
        preferences_json: Preferences;
        version: number;
      }>(
        db,
        'SELECT preferences_json,version FROM user_preferences WHERE user_id=?',
        [user.id],
      );
      if ((record?.version ?? 0) !== body.version)
        fail(409, 'VERSION_CONFLICT', '설정이 변경됐어요. 다시 불러와 주세요.');
      const { version: oldVersion, ...patch } = body;
      const next = filterPreferences(
        { ...defaults, ...record?.preferences_json, ...patch },
        allowed,
      );
      const nextVersion = oldVersion + 1;
      if (record)
        await write(
          db,
          'UPDATE user_preferences SET preferences_json=?,version=? WHERE user_id=?',
          [JSON.stringify(next), nextVersion, user.id],
        );
      else
        await write(
          db,
          'INSERT INTO user_preferences (user_id,preferences_json,version) VALUES (?,?,?)',
          [user.id, JSON.stringify(next), nextVersion],
        );
      return { ...next, version: nextVersion };
    });
  }
}
export function filterPreferences<T extends Preferences>(
  value: T,
  allowed: Set<string>,
): T {
  return {
    ...value,
    pinnedSpaces: value.pinnedSpaces.filter((id) => allowed.has(id)),
    favorites: value.favorites.filter((e) => allowed.has(e.spaceId)),
    recent: value.recent.filter((e) => allowed.has(e.spaceId)),
  };
}
