import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { rows, write, type Sql } from '@papers/server';
import { AuthRepository } from './auth.repository.js';

// Always called inside a transaction. The conditional write locks the account
// and rechecks eligibility even when multiple replicas picked the same UUID.
export async function retire(db: Sql, id: string, actor: string | null) {
  const result = await write(
    db,
    `UPDATE app_user SET name='퇴사한 사용자',login_id=CONCAT('retired:',id),
    password_hash='',must_change_password=0,deleted_by=?,deleted_at=UTC_TIMESTAMP(3),
    deletion_due_at=NULL,version=version+1
    WHERE id=? AND is_active=0 AND role IN ('STAFF','LEAD') AND deleted_at IS NULL
    ${actor === null ? 'AND deletion_due_at<=UTC_TIMESTAMP(3)' : ''}`,
    [actor, id],
  );
  if (!result.affectedRows) return false;
  for (const table of [
    'login_session',
    'user_profile',
    'notification_preference',
  ]) {
    await write(db, `DELETE FROM ${table} WHERE user_id=?`, [id]);
  }
  return true;
}

@Injectable()
export class AccountRetirement
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  constructor(private readonly repository: AuthRepository) {}
  onApplicationBootstrap() {
    const tick = () => {
      if (this.running) return;
      this.running = this.sweep()
        .catch(() => {
          Logger.error('Account retirement sweep failed');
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
  async sweep() {
    // Cover deactivations made by older replicas during a rolling upgrade.
    await write(
      this.repository.db,
      `UPDATE app_user SET deletion_due_at=TIMESTAMPADD(DAY,30,UTC_TIMESTAMP(3)),updated_at=updated_at
      WHERE is_active=0 AND deleted_at IS NULL AND deletion_due_at IS NULL AND role IN ('STAFF','LEAD') LIMIT 100`,
    );
    const due = await rows<{ id: string }>(
      this.repository.db,
      `SELECT id FROM app_user WHERE is_active=0 AND deleted_at IS NULL
      AND role IN ('STAFF','LEAD') AND deletion_due_at<=UTC_TIMESTAMP(3) ORDER BY deletion_due_at,id LIMIT 100`,
    );
    for (const { id } of due) {
      try {
        await this.repository.transaction((db) => retire(db, id, null));
      } catch {
        Logger.error('Account retirement transaction failed');
      }
    }
  }
}
