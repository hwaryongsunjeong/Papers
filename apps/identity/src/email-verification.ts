import { createHmac, randomInt, randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import {
  cookies,
  cookie,
  digest,
  token,
  equal,
  fail,
  rows,
  write,
  transaction,
  safeDiagnosticCode,
  type Sql,
  type database,
} from '@papers/server';
import { AuthRateLimiter } from './rate-limit.js';
import type { SignupMailer } from './signup-mailer.js';

type Proof = {
  status: string;
  expires_at: string;
  verified_until: string | null;
};
type Row = Proof & {
  challenge_id: string;
  email: string;
  code_hash: string;
  attempts: number;
  resend_after: string;
  verified_at: string | null;
};
const timestamp = (value: string) =>
  Date.parse(value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'));
const iso = (value: string | null) =>
  value ? new Date(timestamp(value)).toISOString() : null;
export const codeDigest = (
  key: string,
  id: string,
  email: string,
  code: string,
) =>
  createHmac('sha256', key).update([id, email, code].join('\0')).digest('hex');
export function proofState(row: Proof | undefined, now = Date.now()) {
  if (!row) return 'none';
  if (row.status === 'consumed' || row.status === 'failed') return row.status;
  const expiry =
    row.status === 'verified' ? row.verified_until : row.expires_at;
  return !expiry || timestamp(expiry) <= now ? 'expired' : row.status;
}
function invalid(): never {
  return fail(
    410,
    'EMAIL_VERIFICATION_EXPIRED',
    '이메일 인증이 만료되었거나 변경됐어요. 다시 인증해 주세요.',
  );
}
export class EmailVerification {
  constructor(
    private db: ReturnType<typeof database>,
    private limiter: AuthRateLimiter,
    private mailer: SignupMailer,
    private key: () => string | undefined = () =>
      process.env.EMAIL_VERIFICATION_HMAC_KEY,
  ) {}
  private secret() {
    const value = this.key();
    if (!value || value.length < 32)
      fail(503, 'MAIL_UNAVAILABLE', '이메일 인증 설정을 준비 중이에요.');
    return value;
  }
  private flow(req: Request) {
    const value = cookies(req).pb_signup_verification;
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  }
  private async read(db: Sql, flow: string, lock = false) {
    const [row] = await rows<Row>(
      db,
      'SELECT * FROM signup_email_verifications WHERE flow_hash=?' +
        (lock ? ' FOR UPDATE' : ''),
      [digest(flow)],
    );
    return row;
  }
  private view(row?: Row) {
    return row
      ? {
          state: proofState(row),
          challengeId: row.challenge_id,
          email: row.email,
          expiresAt: iso(row.expires_at),
          resendAfter: iso(row.resend_after),
          verifiedUntil: iso(row.verified_until),
          delivery: this.mailer.delivery,
        }
      : { state: 'none' };
  }
  async status(req: Request) {
    const flow = this.flow(req);
    return this.view(flow ? await this.read(this.db, flow) : undefined);
  }
  async request(req: Request, res: Response, email: string) {
    const secret = this.secret();
    await this.limiter.consume('email-send-ip', digest(req.ip ?? 'unknown'));
    const [user] = await rows<{ id: string }>(
      this.db,
      'SELECT id FROM users WHERE email=?',
      [email],
    );
    if (user)
      fail(
        409,
        'ALREADY_EXISTS',
        '이미 가입한 이메일이에요. 기존 계정으로 로그인해 주세요.',
      );
    await this.limiter.consume('email-cooldown', digest(email));
    await this.limiter.consume('email-send', digest(email));
    const flow = this.flow(req) ?? token();
    cookie(res, 'pb_signup_verification', flow, 40 * 60_000);
    const id = randomUUID(),
      code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await transaction(this.db, async (db) => {
      await write(
        db,
        `INSERT INTO signup_email_verifications (flow_hash,challenge_id,email,code_hash,status,attempts,created_at,expires_at,resend_after,updated_at) VALUES (?,?,?,?,'sending',0,UTC_TIMESTAMP(3),DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 10 MINUTE),DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND),UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE challenge_id=VALUES(challenge_id),email=VALUES(email),code_hash=VALUES(code_hash),status='sending',attempts=0,created_at=VALUES(created_at),expires_at=VALUES(expires_at),resend_after=VALUES(resend_after),verified_at=NULL,verified_until=NULL,consumed_at=NULL,updated_at=VALUES(updated_at)`,
        [digest(flow), id, email, codeDigest(secret, id, email, code)],
      );
    });
    try {
      await this.mailer.send({ email, code, challengeId: id });
    } catch {
      await write(
        this.db,
        "UPDATE signup_email_verifications SET status='failed',updated_at=UTC_TIMESTAMP(3) WHERE flow_hash=? AND challenge_id=? AND status='sending'",
        [digest(flow), id],
      );
      fail(
        503,
        'MAIL_UNAVAILABLE',
        '인증메일을 발송하지 못했어요. 60초 후 다시 시도해 주세요.',
      );
    }
    await write(
      this.db,
      "UPDATE signup_email_verifications SET status='pending',updated_at=UTC_TIMESTAMP(3) WHERE flow_hash=? AND challenge_id=? AND status='sending'",
      [digest(flow), id],
    );
    // Cleanup is bounded and must not turn a delivered mail into a failed response.
    try {
      await write(
        this.db,
        'DELETE FROM signup_email_verifications WHERE updated_at<DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 24 HOUR) ORDER BY updated_at LIMIT 100',
      );
    } catch (error) {
      console.warn(
        'Email verification cleanup deferred',
        safeDiagnosticCode(
          error && typeof error === 'object' && 'code' in error
            ? error.code
            : undefined,
        ),
      );
    }
    const latest = await this.read(this.db, flow);
    if (latest?.challenge_id !== id) invalid();
    return this.view(latest);
  }
  async verify(req: Request, id: string, code: string) {
    const key = this.secret();
    await this.limiter.consume('email-verify-ip', digest(req.ip ?? 'unknown'));
    const flow = this.flow(req);
    if (!flow) invalid();
    const result = await transaction(this.db, async (db) => {
      const row = await this.read(db, flow, true);
      if (!row || row.challenge_id !== id) invalid();
      const state = proofState(row);
      if (state === 'verified') return this.view(row);
      if (state !== 'pending') invalid();
      if (row.attempts >= 5)
        fail(
          429,
          'EMAIL_CODE_LIMIT',
          '인증번호 입력 횟수를 초과했어요. 새 번호를 받아 주세요.',
        );
      if (!equal(row.code_hash, codeDigest(key, id, row.email, code))) {
        await write(
          db,
          'UPDATE signup_email_verifications SET attempts=attempts+1,updated_at=UTC_TIMESTAMP(3) WHERE flow_hash=?',
          [digest(flow)],
        );
        return null; // Commit the failed attempt before returning an error.
      }
      await write(
        db,
        "UPDATE signup_email_verifications SET status='verified',verified_at=UTC_TIMESTAMP(3),verified_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 30 MINUTE),updated_at=UTC_TIMESTAMP(3) WHERE flow_hash=?",
        [digest(flow)],
      );
      return this.view(await this.read(db, flow));
    });
    if (!result)
      fail(
        400,
        'EMAIL_CODE_INVALID',
        '인증번호가 일치하지 않아요. 다시 확인해 주세요.',
      );
    return result;
  }
  async consume(db: Sql, req: Request, id: string, email: string) {
    const flow = this.flow(req);
    if (!flow) invalid();
    const row = await this.read(db, flow, true);
    if (
      !row ||
      row.challenge_id !== id ||
      row.email !== email ||
      proofState(row) !== 'verified'
    )
      invalid();
    await write(
      db,
      "UPDATE signup_email_verifications SET status='consumed',consumed_at=UTC_TIMESTAMP(3),updated_at=UTC_TIMESTAMP(3) WHERE flow_hash=?",
      [digest(flow)],
    );
    return row.verified_at!;
  }
}
