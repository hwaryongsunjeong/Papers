import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { retiredUsersResponseSchema } from '@papers/schemas';
import { write, type Sql } from '@papers/server';
import { DocumentsV2 } from './documents.js';

// Only structured attribution fields. Never replace arbitrary text by name.
const snapshots = [
  ['document', 'author_user_id', 'author_name', true],
  ['document', 'reviewer_user_id', 'reviewer_name', true],
  ['document', 'confirmer_user_id', 'confirmer_name', true],
  ['document_cc', 'cc_user_id', 'cc_name', false],
  ['document_status_history', 'actor_user_id', 'actor_name', false],
  ['comment', 'author_user_id', 'author_name', false],
  ['library_item', 'author_user_id', 'author_name', true],
  ['calendar', 'owner_user_id', 'owner_name', true],
  ['calendar_event', 'author_user_id', 'author_name', true],
  ['course_improvement', 'author_user_id', 'author_name', true],
  ['document_parent_mail', 'requested_by', 'requested_by_name', true],
  ['document_parent_mail_history', 'actor_user_id', 'actor_name', false],
] as const;

export async function maskRetiredNames(db: Sql, ids: string[]) {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  // Independent idempotent statements keep the locks short. Retry the page on failure.
  for (const [table, owner, name, timestamp] of snapshots) {
    await write(
      db,
      `UPDATE ${table} SET ${name}='퇴사한 사용자'${timestamp ? ',updated_at=updated_at' : ''}
      WHERE ${owner} IN (${placeholders}) AND ${name}<>'퇴사한 사용자'`,
      ids,
    );
  }
}

@Injectable()
export class RetiredUsersSync
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private cursor: string | null = null;
  private readonly seen = new Map<string, number>();
  constructor(private readonly documents: DocumentsV2) {}
  onApplicationBootstrap() {
    const base = process.env.IDENTITY_INTERNAL_URL;
    if (!base) return;
    const tick = () => {
      if (this.running) return;
      this.running = this.syncPage(base)
        .catch(() => {
          Logger.error('Retired user name sync failed');
        })
        .finally(() => {
          this.running = undefined;
        });
    };
    this.timer = setInterval(tick, 60000);
    this.timer.unref();
    tick();
  }
  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
  async syncPage(base: string) {
    const url = new URL('/internal/v2/retired-users', base);
    if (this.cursor) url.searchParams.set('after', this.cursor);
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('Retired user list unavailable');
    const page = retiredUsersResponseSchema.parse(await response.json());
    const now = Date.now();
    const ids = page.ids.filter((id) => (this.seen.get(id) ?? 0) <= now);
    await maskRetiredNames(this.documents.db, ids);
    // Catch late writes from requests already running at the time of retirement.
    for (const id of ids)
      this.seen.set(id, now + (this.seen.has(id) ? 86400000 : 60000));
    this.cursor = page.next_cursor;
  }
}
