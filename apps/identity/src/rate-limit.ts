import { HttpException } from '@nestjs/common';
import {
  rows,
  write,
  transaction,
  fail,
  type database,
  type Sql,
} from '@papers/server';

type Pool = ReturnType<typeof database>;
type Scope =
  | 'auth-ip'
  | 'login-failure'
  | 'password-failure'
  | 'email-send-ip'
  | 'email-send'
  | 'email-cooldown'
  | 'email-verify-ip'
  | 'admin-invite-owner'
  | 'admin-invite-company'
  | 'admin-invite-email'
  | 'admin-invite-cooldown';
const limits: Record<Scope, number> = {
  'auth-ip': 100,
  'login-failure': 10,
  'password-failure': 10,
  'email-send-ip': 20,
  'email-send': 5,
  'email-cooldown': 1,
  'email-verify-ip': 60,
  'admin-invite-owner': 100,
  'admin-invite-company': 100,
  'admin-invite-email': 5,
  'admin-invite-cooldown': 1,
};
const limited = () =>
  fail(429, 'AUTH_RATE_LIMIT', '잠시 후 다시 시도해 주세요.');

/** Shared fixed windows use the database clock, never a process-wide capacity cap. */
export class AuthRateLimiter {
  constructor(private readonly db: Pool) {}

  async check(scope: Scope, key: string) {
    const [bucket] = await rows<{ count: number }>(
      this.db,
      'SELECT count FROM auth_rate_buckets WHERE scope=? AND key_hash=? AND expires_at>UTC_TIMESTAMP(3)',
      [scope, key],
    );
    if (bucket && bucket.count >= limits[scope]) limited();
  }

  async consume(scope: Scope, key: string) {
    await transaction(this.db, (db) => this.consumeWithin(db, scope, key));
  }

  /** Reserve in the caller's transaction so rejected batches consume no quota. */
  async consumeWithin(db: Sql, scope: Scope, key: string, amount = 1) {
    if (!Number.isInteger(amount) || amount < 1)
      throw new Error('Invalid quota amount');
    const seconds = scope.endsWith('cooldown') ? 60 : 900;
    // The upsert obtains an exclusive key lock, including first-use races.
    await write(
      db,
      'INSERT INTO auth_rate_buckets (scope,key_hash,window_start,count,expires_at) VALUES (?,?,UTC_TIMESTAMP(3),0,TIMESTAMPADD(SECOND,?,UTC_TIMESTAMP(3))) ON DUPLICATE KEY UPDATE key_hash=key_hash',
      [scope, key, seconds],
    );
    const [bucket] = await rows<{ count: number; expired: number }>(
      db,
      'SELECT count,expires_at<=UTC_TIMESTAMP(3) AS expired FROM auth_rate_buckets WHERE scope=? AND key_hash=? FOR UPDATE',
      [scope, key],
    );
    if ((bucket.expired ? 0 : bucket.count) + amount > limits[scope]) {
      if (scope.startsWith('admin-invite-'))
        fail(
          429,
          'INVITE_RATE_LIMIT',
          '초대 발송 한도에 도달했어요. 재발송은 1분 뒤, 반복 발송은 잠시 후 다시 시도해 주세요.',
        );
      limited();
    }
    if (bucket.expired) {
      await write(
        db,
        'UPDATE auth_rate_buckets SET count=?,window_start=UTC_TIMESTAMP(3),expires_at=TIMESTAMPADD(SECOND,?,UTC_TIMESTAMP(3)) WHERE scope=? AND key_hash=?',
        [amount, seconds, scope, key],
      );
    } else {
      await write(
        db,
        'UPDATE auth_rate_buckets SET count=count+? WHERE scope=? AND key_hash=?',
        [amount, scope, key],
      );
    }
  }

  async clear(scope: Scope, key: string) {
    await write(
      this.db,
      'DELETE FROM auth_rate_buckets WHERE scope=? AND key_hash=?',
      [scope, key],
    );
  }

  async cleanup() {
    await write(
      this.db,
      'DELETE FROM auth_rate_buckets WHERE expires_at<=UTC_TIMESTAMP(3) ORDER BY expires_at LIMIT 100',
    );
  }

  async failures<T>(
    scope: 'login-failure' | 'password-failure',
    key: string,
    failureCode: string,
    action: () => Promise<T>,
  ): Promise<T> {
    await this.check(scope, key);
    let result: T;
    try {
      result = await action();
    } catch (error) {
      const response =
        error instanceof HttpException ? error.getResponse() : null;
      if (
        response &&
        typeof response === 'object' &&
        'code' in response &&
        response.code === failureCode
      )
        await this.consume(scope, key);
      throw error;
    }
    await this.clear(scope, key);
    return result;
  }
}
