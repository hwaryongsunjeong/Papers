import { randomUUID, randomBytes, scrypt } from 'node:crypto';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  database,
  rows,
  write,
  cookies,
  token,
  digest,
  equal,
  cookie,
  fail,
  origin,
  safeDiagnosticCode,
  type Sql,
  type Principal,
} from '@papers/server';
import { AuthRateLimiter } from './rate-limit.js';
import { EmailVerification } from './email-verification.js';
import { createSignupMailer } from './signup-mailer.js';
const lifetime = 7 * 24 * 60 * 60 * 1000;
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${(await derive(password, salt)).toString('hex')}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const [algorithm, salt, key] = encoded.split('$');
  if (algorithm !== 'scrypt' || !salt || !key) return false;
  return equal((await derive(password, salt)).toString('hex'), key);
}
@Injectable()
export class Identity implements OnModuleDestroy {
  readonly db = database('identity');
  readonly rateLimit = new AuthRateLimiter(this.db);
  readonly signupMailer = createSignupMailer();
  readonly emailVerification = new EmailVerification(
    this.db,
    this.rateLimit,
    this.signupMailer,
  );
  private nextCleanupAt = 0;
  async onModuleDestroy() {
    this.signupMailer.close();
    await this.db.end();
  }
  async throttle(req: Request) {
    if (Date.now() >= this.nextCleanupAt) {
      this.nextCleanupAt = Date.now() + 60_000;
      try {
        await this.rateLimit.cleanup();
      } catch (error) {
        // Expiry is enforced when consuming a bucket; cleanup only reclaims rows.
        // Retry at the next scheduled interval without exposing SQL or credentials.
        const code =
          error && typeof error === 'object' && 'code' in error
            ? error.code
            : undefined;
        console.warn('Auth rate cleanup deferred', safeDiagnosticCode(code));
      }
    }
    await this.rateLimit.consume('auth-ip', digest(req.ip ?? 'unknown'));
  }
  loginAttempt<T>(req: Request, email: string, action: () => Promise<T>) {
    return this.rateLimit.failures(
      'login-failure',
      digest((req.ip ?? 'unknown') + '\0' + email),
      'LOGIN_FAILED',
      action,
    );
  }
  passwordAttempt<T>(userId: string, action: () => Promise<T>) {
    return this.rateLimit.failures(
      'password-failure',
      digest(userId),
      'CURRENT_PASSWORD_INVALID',
      action,
    );
  }
  async user(req: Request, db: Sql = this.db) {
    const session = cookies(req).pb_session;
    if (!session) return null;
    const [row] = await rows<{
      id: string;
      name: string;
      email: string;
      csrf_hash: string;
    }>(
      db,
      "SELECT u.id,u.name,u.email,s.csrf_hash FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP(3) AND u.status='active'",
      [digest(session)],
    );
    return row ?? null;
  }
  async require(req: Request, db: Sql = this.db) {
    const user = await this.user(req, db);
    if (!user) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    return user;
  }
  async mutation(req: Request) {
    origin(req);
    const csrf = req.get('x-csrf-token') ?? '',
      jar = cookies(req);
    if (!csrf || !jar.pb_csrf || !equal(csrf, jar.pb_csrf))
      fail(403, 'CSRF_INVALID', '페이지를 새로고침한 뒤 다시 시도해 주세요.');
    const user = await this.user(req);
    if (user && !equal(digest(csrf), user.csrf_hash))
      fail(403, 'CSRF_INVALID', '세션이 변경됐습니다. 다시 시도해 주세요.');
  }
  async session(db: Sql, req: Request, userId: string) {
    const sessionToken = token(),
      csrfToken = token();
    const old = cookies(req).pb_session;
    if (old)
      await write(db, 'DELETE FROM sessions WHERE token_hash=?', [digest(old)]);
    await write(
      db,
      'INSERT INTO sessions (token_hash,user_id,expires_at,csrf_hash) VALUES (?,?,?,?)',
      [
        digest(sessionToken),
        userId,
        new Date(Date.now() + lifetime),
        digest(csrfToken),
      ],
    );
    return { sessionToken, csrfToken };
  }
  setSession(
    res: Response,
    session: { sessionToken: string; csrfToken: string },
  ) {
    cookie(res, 'pb_session', session.sessionToken, lifetime);
    cookie(res, 'pb_csrf', session.csrfToken, lifetime);
  }
  async me(
    req: Request,
    res: Response,
  ): Promise<Principal | { user: null; csrfToken: string }> {
    res.setHeader('Cache-Control', 'no-store');
    const user = await this.user(req);
    let csrfToken = cookies(req).pb_csrf ?? '';
    if (!csrfToken || (user && !equal(digest(csrfToken), user.csrf_hash))) {
      csrfToken = token();
      cookie(res, 'pb_csrf', csrfToken, lifetime);
      if (user)
        await write(
          this.db,
          'UPDATE sessions SET csrf_hash=? WHERE token_hash=?',
          [digest(csrfToken), digest(cookies(req).pb_session)],
        );
    }
    if (!user) return { user: null, csrfToken };
    const companies = await rows<Principal['companies'][number]>(
      this.db,
      "SELECT c.id,c.name,m.role,m.is_administrator AS isAdministrator,m.employee_enabled AS employeeEnabled,m.employee_role AS employeeRole,c.policy_version AS policyVersion,(c.owner_user_id=m.user_id) AS isOwner FROM companies c JOIN memberships m ON m.company_id=c.id WHERE m.user_id=? AND m.status='active'",
      [user.id],
    );
    const spaces = await rows<Principal['spaces'][number]>(
      this.db,
      "SELECT s.id,s.company_id AS companyId,s.name,s.color,s.game_id AS gameId,IF(m.is_administrator AND (NOT m.employee_enabled OR NOT EXISTS(SELECT 1 FROM space_memberships sm2 WHERE sm2.space_id=s.id AND sm2.user_id=m.user_id)),'admin',m.role) AS role,m.is_administrator AS isAdministrator,m.employee_enabled AS employeeEnabled,m.team_id AS teamId FROM spaces s JOIN memberships m ON m.company_id=s.company_id WHERE m.user_id=? AND m.status='active' AND s.deleted_at IS NULL AND (m.is_administrator=TRUE OR EXISTS(SELECT 1 FROM space_memberships sm WHERE sm.space_id=s.id AND sm.user_id=m.user_id))",
      [user.id],
    );
    const requested = req.query.spaceId;
    const space =
      typeof requested === 'string'
        ? spaces.find((s) => s.id === requested)
        : undefined;
    if (requested && !space)
      fail(404, 'SPACE_NOT_FOUND', '스페이스를 찾을 수 없습니다.');
    const created = await rows(
      this.db,
      'SELECT id FROM companies WHERE founder_user_id=? UNION SELECT company_id AS id FROM company_creation_claims WHERE founder_user_id=? OR normalized_email=?',
      [user.id, user.id, user.email],
    );
    return {
      canCreateCompany: created.length === 0,
      user: { id: user.id, name: user.name, email: user.email },
      csrfToken,
      companies,
      spaces,
      space,
    };
  }
  async membership(
    req: Request,
    companyId: string,
    admin = false,
    db: Sql = this.db,
  ) {
    const user = await this.require(req, db);
    const [member] = await rows<{
      id: string;
      role: string;
      isAdministrator: number;
    }>(
      db,
      "SELECT id,role,is_administrator AS isAdministrator FROM memberships WHERE user_id=? AND company_id=? AND status='active'",
      [user.id, companyId],
    );
    if (!member) fail(404, 'COMPANY_NOT_FOUND', '회사를 찾을 수 없습니다.');
    if (admin && !member.isAdministrator && member.role !== 'admin')
      fail(403, 'ADMIN_REQUIRED', '관리자만 변경할 수 있습니다.');
    return {
      ...user,
      role: member.role,
      isAdministrator: !!member.isAdministrator,
    };
  }
  async team(db: Sql, companyId: string, teamName?: string) {
    if (!teamName) return null;
    const [existing] = await rows<{ id: string }>(
      db,
      'SELECT id FROM teams WHERE company_id=? AND name=?',
      [companyId, teamName],
    );
    if (existing) return existing.id;
    const id = randomUUID();
    await write(db, 'INSERT INTO teams (id,company_id,name) VALUES (?,?,?)', [
      id,
      companyId,
      teamName,
    ]);
    return id;
  }
}
