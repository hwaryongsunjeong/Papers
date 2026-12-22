import { createHmac, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  authSessionSchema,
  identityUserSchema,
  type ChangePasswordRequest,
  type LoginRequest,
} from '@papers/schemas';
import {
  type Sql,
  cookies,
  cookie,
  digest,
  equal,
  fail,
  origin,
  token,
} from '@papers/server';
import { hashPassword, verifyPassword } from '../../auth.js';
import { AuthRateLimiter } from '../../rate-limit.js';
import { AuthRepository, type UserRow } from './auth.repository.js';

const lifetime = 12 * 60 * 60 * 1000;
const invalidCredentials = () =>
  fail(401, 'INVALID_CREDENTIALS', '아이디 또는 비밀번호가 맞지 않아요.');
const dummyHash = 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);
export function publicUser(row: UserRow) {
  return identityUserSchema.parse({
    id: row.id,
    login_id: row.login_id,
    name: row.name,
    role: row.role,
    department_key: row.dept_key,
    is_active: !!row.is_active,
    must_change_password: !!row.must_change_password,
    version: row.version,
    deletion_due_at: row.deletion_due_at
      ? new Date(
          row.deletion_due_at.replace(' ', 'T') +
            (row.deletion_due_at.endsWith('Z') ? '' : 'Z'),
        ).toISOString()
      : null,
    created_at: new Date(
      row.created_at.replace(' ', 'T') +
        (row.created_at.endsWith('Z') ? '' : 'Z'),
    ).toISOString(),
  });
}
// Session-bound token, reproducible for /me without storing another plaintext secret.
export function csrfFor(sessionToken: string) {
  return createHmac('sha256', sessionToken)
    .update('papers:identity:v2:csrf')
    .digest('base64url');
}
@Injectable()
export class AuthService {
  readonly limiter: AuthRateLimiter;
  constructor(readonly repository: AuthRepository) {
    this.limiter = new AuthRateLimiter(repository.db);
  }
  async principal(req: Request, allowPasswordChange = false) {
    const raw = cookies(req).pb_session;
    if (!raw || raw.length > 256)
      fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    const row = await this.repository.session(digest(raw));
    if (!row) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    const user = publicUser(row);
    if (user.must_change_password && !allowPasswordChange)
      fail(403, 'PASSWORD_CHANGE_REQUIRED', '먼저 비밀번호를 변경해 주세요.');
    return { row, user, raw };
  }
  checkCsrf(req: Request, raw: string) {
    origin(req);
    if (!equal(req.get('x-csrf-token') ?? '', csrfFor(raw)))
      fail(403, 'CSRF_INVALID', '페이지를 새로고침한 뒤 다시 시도해 주세요.');
  }
  async login(req: Request, res: Response, input: LoginRequest) {
    // Initial login has no session token yet: require the configured exact Origin.
    origin(req);
    await this.limiter.consume('auth-ip', digest(req.ip ?? 'unknown'));
    const result = await this.limiter.failures(
      'login-failure',
      digest((req.ip ?? 'unknown') + '\0v2\0' + input.login_id),
      'INVALID_CREDENTIALS',
      async () => {
        const found = await this.repository.byLogin(input.login_id);
        const valid = await verifyPassword(
          input.password,
          found?.password_hash ?? dummyHash,
        );
        if (!found || !found.is_active || !valid) invalidCredentials();
        return this.repository.transaction(async (db) => {
          const latest = await this.repository.lockUser(db, found.id);
          if (
            !latest ||
            !latest.is_active ||
            (latest.password_hash !== found.password_hash &&
              !(await verifyPassword(input.password, latest.password_hash)))
          )
            invalidCredentials();
          const raw = token();
          const response = authSessionSchema.parse({
            user: publicUser(latest),
            csrf_token: csrfFor(raw),
          });
          const old = cookies(req).pb_session;
          if (old) await this.repository.revoke(db, digest(old));
          await this.repository.createSession(
            db,
            randomUUID(),
            digest(raw),
            latest.id,
          );
          return { raw, response };
        });
      },
    );
    cookie(res, 'pb_session', result.raw, lifetime);
    cookie(res, 'pb_csrf', '', 0);
    return result.response;
  }
  async me(req: Request) {
    const current = await this.principal(req, true);
    return authSessionSchema.parse({
      user: current.user,
      csrf_token: csrfFor(current.raw),
    });
  }
  async updateSettings<T>(
    req: Request,
    save: (db: Sql, user: UserRow) => Promise<T>,
  ) {
    const { user, raw } = await this.principal(req);
    return this.repository.transaction(async (db) => {
      // Logout, deactivation and reset take the same account lock.
      const current = await this.repository.lockUser(db, user.id);
      if (
        !current?.is_active ||
        !(await this.repository.session(digest(raw), db))
      )
        fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
      if (current.must_change_password)
        fail(403, 'PASSWORD_CHANGE_REQUIRED', '먼저 비밀번호를 변경해 주세요.');
      return save(db, current);
    });
  }
  async changePassword(req: Request, input: ChangePasswordRequest) {
    const current = await this.principal(req, true);
    this.checkCsrf(req, current.raw);
    await this.limiter.consume('auth-ip', digest(req.ip ?? 'unknown'));
    return this.limiter.failures(
      'password-failure',
      digest('v2\0' + current.user.id),
      'INVALID_CREDENTIALS',
      async () => {
        // Hash outside the lock; recheck both account and session inside the transaction.
        const newHash = await hashPassword(input.new_password);
        await this.repository.transaction(async (db) => {
          const user = await this.repository.lockUser(db, current.user.id);
          const session = await this.repository.session(
            digest(current.raw),
            db,
          );
          if (!user || !user.is_active || !session)
            fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
          if (
            !(await verifyPassword(input.current_password, user.password_hash))
          )
            fail(401, 'INVALID_CREDENTIALS', '현재 비밀번호가 맞지 않아요.');
          if (input.current_password === input.new_password)
            fail(
              400,
              'PASSWORD_REUSED',
              '현재 비밀번호와 다른 비밀번호를 입력해 주세요.',
            );
          await this.repository.changePassword(
            db,
            user.id,
            newHash,
            session.session_id,
          );
        });
      },
    );
  }
  async logout(req: Request, res: Response) {
    const current = await this.principal(req, true);
    this.checkCsrf(req, current.raw);
    await this.repository.transaction(async (db) => {
      await this.repository.lockUser(db, current.user.id);
      await this.repository.revoke(db, digest(current.raw));
    });
    cookie(res, 'pb_session', '', 0);
    cookie(res, 'pb_csrf', '', 0);
  }
}
