import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Req,
  Res,
  Param,
  Body,
  Injectable,
  HttpCode,
  type OnModuleInit,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import {
  rows,
  write,
  transaction,
  parse,
  uuid,
  email,
  name,
  password,
  version,
  digest,
  token,
  fail,
  page,
  pageQuery,
  cursor,
  webOrigin,
  safeDiagnosticCode,
  type Sql,
} from '@papers/server';
import { Identity, hashPassword } from './auth.js';
import { AuthRateLimiter } from './rate-limit.js';
import {
  agreements,
  employeeRange,
  batchInput,
  sealToken,
  openToken,
  inviteKey,
  companyName,
} from './company-policy.js';

type Company = {
  id: string;
  name: string;
  owner_user_id: string | null;
  policy_version: number;
};
type Membership = {
  id: string;
  user_id: string;
  role: string;
  is_administrator: number;
  employee_enabled: number;
  employee_role: string | null;
  version: number;
  status: string;
  team_id: string | null;
};
type Invitation = {
  id: string;
  company_id: string;
  email: string;
  expires_at: string;
  accepted_at: string | null;
  revoked_at: string | null;
  delivery_status: string;
};
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const memberFields =
  'm.user_id AS id,u.name,u.email,m.role,m.is_administrator AS isAdministrator,m.employee_enabled AS employeeEnabled,m.employee_role AS employeeRole,m.team_id AS teamId,m.version,m.status';

@Injectable()
export class CompanyAdministration implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  constructor(readonly identity: Identity) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.deliver(), 5000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async company(db: Sql, id: string) {
    const [company] = await rows<Company>(
      db,
      'SELECT id,name,owner_user_id,policy_version FROM companies WHERE id=? FOR UPDATE',
      [parse(uuid, id)],
    );
    if (!company || company.policy_version !== 2)
      fail(404, 'COMPANY_NOT_FOUND', '회사 관리 페이지를 찾을 수 없습니다.');
    return company;
  }
  async owner(req: Request, db: Sql, id: string) {
    const company = await this.company(db, id);
    const user = await this.identity.membership(req, id, false, db);
    if (company.owner_user_id !== user.id)
      fail(403, 'OWNER_REQUIRED', '대표만 관리자를 관리할 수 있어요.');
    return { company, user };
  }
  async member(db: Sql, companyId: string, userId: string) {
    const [member] = await rows<Membership>(
      db,
      'SELECT * FROM memberships WHERE company_id=? AND user_id=? FOR UPDATE',
      [companyId, parse(uuid, userId)],
    );
    if (!member) fail(404, 'MEMBER_NOT_FOUND', '구성원을 찾을 수 없습니다.');
    return member;
  }
  async reserveDelivery(
    db: Sql,
    companyId: string,
    actorId: string,
    emails: string[],
  ) {
    if (!emails.length) return;
    const rate = new AuthRateLimiter(this.identity.db);
    await rate.consumeWithin(
      db,
      'admin-invite-owner',
      digest(actorId),
      emails.length,
    );
    await rate.consumeWithin(
      db,
      'admin-invite-company',
      digest(companyId),
      emails.length,
    );
    // Stable ordering also avoids deadlocks across companies sharing recipients.
    for (const email of [...emails].sort()) {
      await rate.consumeWithin(db, 'admin-invite-email', digest(email));
      await rate.consumeWithin(db, 'admin-invite-cooldown', digest(email));
    }
  }
  async audit(
    db: Sql,
    companyId: string,
    actor: string,
    target: string | null,
    action: string,
    detail: unknown,
    requestId: string | null = null,
  ) {
    await write(
      db,
      'INSERT INTO company_permission_audit (id,company_id,actor_user_id,target_user_id,action,detail_json,request_id) VALUES (?,?,?,?,?,?,?)',
      [
        randomUUID(),
        companyId,
        actor,
        target,
        action,
        JSON.stringify(detail),
        requestId,
      ],
    );
  }
  async spaces(db: Sql, companyId: string, userId: string, ids: string[]) {
    for (const id of ids) {
      const [space] = await rows(
        db,
        'SELECT id FROM spaces WHERE id=? AND company_id=? AND deleted_at IS NULL',
        [id, companyId],
      );
      if (!space)
        fail(400, 'INVALID_SPACE', '회사의 활성 스페이스를 선택해 주세요.');
    }
    await write(
      db,
      'DELETE sm FROM space_memberships sm JOIN spaces s ON s.id=sm.space_id WHERE s.company_id=? AND sm.user_id=?',
      [companyId, userId],
    );
    for (const id of new Set(ids))
      await write(
        db,
        'INSERT INTO space_memberships(space_id,user_id) VALUES (?,?)',
        [id, userId],
      );
  }
  // Locks follow the company → invitation order used when issuing invitations.
  async pendingInvitation(
    db: Sql,
    key: 'token_hash' | 'id',
    value: string,
    address?: string,
  ) {
    const [anchor] = await rows<{ company_id: string; email: string }>(
      db,
      `SELECT company_id,email FROM admin_invitations WHERE ${key}=?`,
      [value],
    );
    if (!anchor || (address !== undefined && anchor.email !== address))
      fail(410, 'INVITE_UNAVAILABLE', '만료되었거나 사용된 초대예요.');
    const company = await this.company(db, anchor.company_id);
    const [invite] = await rows<Invitation>(
      db,
      `SELECT * FROM admin_invitations WHERE ${key}=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE`,
      [value],
    );
    if (!invite)
      fail(410, 'INVITE_UNAVAILABLE', '만료되었거나 사용된 초대예요.');
    return { company, invite };
  }
  async join(db: Sql, company: Company, invite: Invitation, userId: string) {
    const [member] = await rows<Membership>(
      db,
      'SELECT * FROM memberships WHERE company_id=? AND user_id=? FOR UPDATE',
      [company.id, userId],
    );
    if (company.owner_user_id === userId)
      fail(409, 'OWNER_ACCOUNT', '대표 계정은 관리자 초대 대상이 아니에요.');
    if (member?.is_administrator)
      fail(409, 'ALREADY_ADMIN', '이미 관리자 계정이에요.');
    if (member)
      await write(
        db,
        "UPDATE memberships SET role='admin',is_administrator=TRUE,employee_enabled=FALSE,employee_role=NULL,status='active',version=version+1 WHERE id=?",
        [member.id],
      );
    else
      await write(
        db,
        "INSERT INTO memberships(id,company_id,user_id,role,is_administrator,employee_enabled,employee_role) VALUES (?,?,?,'admin',TRUE,FALSE,NULL)",
        [randomUUID(), company.id, userId],
      );
    await write(
      db,
      'UPDATE admin_invitations SET accepted_at=UTC_TIMESTAMP(3),token_cipher=NULL WHERE id=?',
      [invite.id],
    );
    await write(
      db,
      'UPDATE companies SET administrator_initialized_at=COALESCE(administrator_initialized_at,UTC_TIMESTAMP(3)) WHERE id=?',
      [company.id],
    );
    await this.audit(db, company.id, userId, userId, 'invite-accept', {
      inviteId: invite.id,
    });
  }
  async invitation(
    db: Sql,
    companyId: string,
    batchId: string,
    address: string,
  ) {
    const id = randomUUID(),
      secret = token();
    await write(
      db,
      'INSERT INTO admin_invitations(id,batch_id,company_id,email,token_hash,token_cipher,expires_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        batchId,
        companyId,
        address,
        digest(secret),
        sealToken(secret),
        new Date(Date.now() + 7 * 86400000),
      ],
    );
    return id;
  }
  async deliver() {
    if (this.running) return;
    this.running = true;
    try {
      await write(
        this.identity.db,
        "UPDATE admin_invitations SET delivery_status='failed',lease_id=NULL,lease_until=NULL,last_error='MAIL_UNAVAILABLE' WHERE delivery_status='sending' AND lease_until<UTC_TIMESTAMP(3) AND attempt_count>=3",
      );
      const jobs = await transaction(this.identity.db, async (db) => {
        const jobs = await rows<{
          id: string;
          email: string;
          token_cipher: string;
          company: string;
          attempt_count: number;
        }>(
          db,
          "SELECT i.id,i.email,i.token_cipher,c.name AS company,i.attempt_count FROM admin_invitations i JOIN companies c ON c.id=i.company_id WHERE i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>UTC_TIMESTAMP(3) AND i.attempt_count<3 AND i.token_cipher IS NOT NULL AND ((i.delivery_status IN ('queued','retry') AND i.next_attempt_at<=UTC_TIMESTAMP(3)) OR (i.delivery_status='sending' AND i.lease_until<UTC_TIMESTAMP(3))) ORDER BY i.created_at LIMIT 3 FOR UPDATE SKIP LOCKED",
        );
        return Promise.all(
          jobs.map(async (job) => {
            const lease = randomUUID();
            await write(
              db,
              "UPDATE admin_invitations SET delivery_status='sending',attempt_count=attempt_count+1,lease_id=?,lease_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 2 MINUTE) WHERE id=?",
              [lease, job.id],
            );
            return { ...job, lease };
          }),
        );
      });
      await Promise.all(
        jobs.map(async (job) => {
          try {
            const secret = openToken(job.token_cipher);
            await this.identity.signupMailer.send({
              email: job.email,
              code: '',
              challengeId: job.id,
              inviteUrl: webOrigin() + '/admin-invite/' + secret,
              companyName: job.company,
            });
            await write(
              this.identity.db,
              'UPDATE admin_invitations SET delivery_status=?,token_cipher=NULL,lease_id=NULL,lease_until=NULL,last_error=NULL WHERE id=? AND lease_id=?',
              [
                this.identity.signupMailer.delivery === 'local'
                  ? 'local'
                  : 'sent',
                job.id,
                job.lease,
              ],
            );
          } catch (error) {
            const code = safeDiagnosticCode(
              error && typeof error === 'object' && 'code' in error
                ? error.code
                : undefined,
            );
            console.warn('Invitation delivery deferred', code);
            await write(
              this.identity.db,
              "UPDATE admin_invitations SET delivery_status=?,lease_id=NULL,lease_until=NULL,last_error='MAIL_UNAVAILABLE',next_attempt_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE id=? AND lease_id=?",
              [job.attempt_count >= 2 ? 'failed' : 'retry', job.id, job.lease],
            );
          }
        }),
      );
    } catch (error) {
      console.warn(
        'Invitation queue deferred',
        safeDiagnosticCode(
          error && typeof error === 'object' && 'code' in error
            ? error.code
            : undefined,
        ),
      );
    } finally {
      this.running = false;
    }
  }
}

@Controller('v1')
export class CompanyAdministrationController {
  constructor(
    private readonly service: CompanyAdministration,
    private readonly identity: Identity,
  ) {}
  @Post('auth/register') async register(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z
        .object({
          name,
          email,
          password,
          emailVerificationId: uuid.optional(),
          adminInvitationToken: tokenSchema.optional(),
          agreements,
        })
        .strict()
        .refine((v) => !v.emailVerificationId !== !v.adminInvitationToken),
      input,
    );
    await this.identity.throttle(req);
    const hashed = await hashPassword(b.password);
    const result = await transaction(this.identity.db, async (db) => {
      // The invitation stays pending; joining happens only on explicit accept.
      if (b.adminInvitationToken)
        await this.service.pendingInvitation(
          db,
          'token_hash',
          digest(b.adminInvitationToken),
          b.email,
        );
      const verified = b.adminInvitationToken
        ? null
        : await this.identity.emailVerification.consume(
            db,
            req,
            b.emailVerificationId!,
            b.email,
          );
      const id = randomUUID();
      await write(
        db,
        'INSERT INTO users(id,email,name,password_hash,email_verified_at) VALUES (?,?,?,?,COALESCE(?,UTC_TIMESTAMP(3)))',
        [id, b.email, b.name, hashed, verified],
      );
      await write(
        db,
        'INSERT INTO account_agreements(user_id,terms_version,privacy_version) VALUES (?,?,?)',
        [id, b.agreements.terms, b.agreements.privacy],
      );
      return { id, session: await this.identity.session(db, req, id) };
    });
    this.identity.setSession(res, result.session);
    return { userId: result.id, csrfToken: result.session.csrfToken };
  }
  @Post('companies') async create(@Req() req: Request, @Body() input: unknown) {
    await this.identity.mutation(req);
    const b = parse(
      z.object({ name: companyName, employeeRange, requestId: uuid }).strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      const user = await this.identity.require(req, db);
      await rows(db, 'SELECT id FROM users WHERE id=? FOR UPDATE', [user.id]);
      const hash = digest(JSON.stringify([b.name, b.employeeRange]));
      const [old] = await rows<{
        id: string;
        creation_request_id: string;
        creation_request_hash: string;
      }>(
        db,
        'SELECT c.id,c.creation_request_id,c.creation_request_hash FROM company_creation_claims cl JOIN companies c ON c.id=cl.company_id WHERE cl.normalized_email=? OR cl.founder_user_id=?',
        [user.email, user.id],
      );
      if (old) {
        if (
          old.creation_request_id === b.requestId &&
          old.creation_request_hash === hash
        )
          return { companyId: old.id };
        fail(
          409,
          'COMPANY_ALREADY_CREATED',
          '이미 만든 회사가 있어요. 홈에서 확인해 주세요.',
        );
      }
      const prior = await rows(
        db,
        'SELECT id FROM companies WHERE founder_user_id=?',
        [user.id],
      );
      if (prior.length)
        fail(409, 'COMPANY_ALREADY_CREATED', '이미 만든 회사가 있어요.');
      const id = randomUUID();
      await write(
        db,
        'INSERT INTO companies(id,name,founder_user_id,owner_user_id,employee_range,policy_version,creation_request_id,creation_request_hash) VALUES (?,?,?,?,?,2,?,?)',
        [id, b.name, user.id, user.id, b.employeeRange, b.requestId, hash],
      );
      await write(
        db,
        'INSERT INTO company_creation_claims(normalized_email,founder_user_id,company_id) VALUES (?,?,?)',
        [user.email, user.id, id],
      );
      await write(
        db,
        "INSERT INTO memberships(id,company_id,user_id,role,employee_role,employee_enabled,is_administrator) VALUES (?,?,?,'executive','executive',TRUE,FALSE)",
        [randomUUID(), id, user.id],
      );
      return { companyId: id };
    });
  }
  @Get('companies/:id/administrators') async administrators(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const q = parse(pageQuery, req.query);
    const inviteCursor = parse(uuid.optional(), req.query.inviteCursor);
    return transaction(this.identity.db, async (db) => {
      await this.service.owner(req, db, id);
      const items = await rows<{ id: string }>(
        db,
        `SELECT ${memberFields} FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.company_id=? AND m.is_administrator=TRUE AND m.user_id>? ORDER BY m.user_id LIMIT ?`,
        [id, cursor(q.cursor), q.limit + 1],
      );
      const invites = await rows<{ id: string }>(
        db,
        'SELECT id,email,expires_at AS expiresAt,accepted_at AS acceptedAt,revoked_at AS revokedAt,delivery_status AS deliveryStatus,batch_id AS batchId FROM admin_invitations WHERE company_id=? AND accepted_at IS NULL AND revoked_at IS NULL AND id>? ORDER BY id LIMIT 101',
        [id, cursor(inviteCursor)],
      );
      const assignments = await rows<{ userId: string; spaceId: string }>(
        db,
        'SELECT sm.user_id AS userId,sm.space_id AS spaceId FROM space_memberships sm JOIN spaces s ON s.id=sm.space_id WHERE s.company_id=? AND s.deleted_at IS NULL',
        [id],
      );
      return {
        ...page(
          items.map((m) => ({
            ...m,
            spaceIds: assignments
              .filter((a) => a.userId === m.id)
              .map((a) => a.spaceId),
          })),
          q.limit,
        ),
        invites: page(invites, 100).items,
        invitesNextCursor: page(invites, 100).nextCursor,
        delivery: this.identity.signupMailer.delivery,
        spaces: await rows(
          db,
          'SELECT id,name FROM spaces WHERE company_id=? AND deleted_at IS NULL',
          [id],
        ),
        teams: await rows(db, 'SELECT id,name FROM teams WHERE company_id=?', [
          id,
        ]),
      };
    });
  }
  @Post('companies/:id/admin-invitation-batches') async batch(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(batchInput, input);
    inviteKey();
    const result = await transaction(this.identity.db, async (db) => {
      const { user } = await this.service.owner(req, db, id);
      const hash = digest(JSON.stringify([...b.emails].sort()));
      const [old] = await rows<{ id: string; request_hash: string }>(
        db,
        'SELECT id,request_hash FROM admin_invite_batches WHERE company_id=? AND request_id=?',
        [id, b.requestId],
      );
      if (old) {
        if (old.request_hash !== hash)
          fail(409, 'REQUEST_CONFLICT', '요청 내용이 변경됐어요.');
        const [audit] = await rows<{ detail: { results: unknown[] } }>(
          db,
          "SELECT detail_json AS detail FROM company_permission_audit WHERE company_id=? AND action='invite-batch' AND detail_json->>'$.batchId'=? LIMIT 1",
          [id, old.id],
        );
        return { batchId: old.id, results: audit?.detail.results ?? [] };
      }
      const batchId = randomUUID();
      await write(
        db,
        'INSERT INTO admin_invite_batches(id,company_id,owner_user_id,request_id,request_hash) VALUES (?,?,?,?,?)',
        [batchId, id, user.id, b.requestId, hash],
      );
      const results = [];
      for (const address of b.emails) {
        const [existing] = await rows(
          db,
          'SELECT m.id FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.company_id=? AND u.email=? AND m.is_administrator=TRUE',
          [id, address],
        );
        if (existing || address === user.email) {
          results.push({ email: address, status: 'already-member' });
          continue;
        }
        const [pending] = await rows(
          db,
          'SELECT id FROM admin_invitations WHERE company_id=? AND email=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP(3)',
          [id, address],
        );
        if (pending) {
          results.push({ email: address, status: 'pending' });
          continue;
        }
        const inviteId = await this.service.invitation(
          db,
          id,
          batchId,
          address,
        );
        results.push({ email: address, status: 'queued', id: inviteId });
      }
      await this.service.reserveDelivery(
        db,
        id,
        user.id,
        results.filter((r) => r.status === 'queued').map((r) => r.email),
      );
      await this.service.audit(db, id, user.id, null, 'invite-batch', {
        batchId,
        results,
      });
      return { batchId, results };
    });
    void this.service.deliver();
    return result;
  }
  @Get('companies/:id/admin-invitation-batches/:batchId') async batchStatus(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('batchId') batchId: string,
  ) {
    return transaction(this.identity.db, async (db) => {
      await this.service.owner(req, db, id);
      const [batch] = await rows(
        db,
        'SELECT id FROM admin_invite_batches WHERE company_id=? AND id=?',
        [id, parse(uuid, batchId)],
      );
      if (!batch) fail(404, 'BATCH_NOT_FOUND', '초대 발송 내역이 없습니다.');
      return {
        items: await rows(
          db,
          'SELECT id,email,delivery_status AS deliveryStatus,last_error AS lastError FROM admin_invitations WHERE batch_id=?',
          [batchId],
        ),
      };
    });
  }
  @Post('companies/:id/admin-invitations/:inviteId/resend') async resend(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    inviteKey();
    const b = parse(z.object({ requestId: uuid }).strict(), input);
    const result = await transaction(this.identity.db, async (db) => {
      const { user } = await this.service.owner(req, db, id);
      const [invite] = await rows<
        Invitation & { batch_id: string; resend_request_id: string | null }
      >(
        db,
        'SELECT * FROM admin_invitations WHERE id=? AND company_id=? FOR UPDATE',
        [parse(uuid, inviteId), id],
      );
      if (!invite) fail(404, 'INVITE_INVALID', '초대를 찾을 수 없습니다.');
      if (invite.resend_request_id === b.requestId) return { ok: true };
      if (invite.accepted_at || invite.revoked_at)
        fail(409, 'INVITE_USED', '이미 처리된 초대예요.');
      const [latest] = await rows(
        db,
        'SELECT id FROM admin_invitations WHERE company_id=? AND email=? AND id<>? AND revoked_at IS NULL AND accepted_at IS NULL AND expires_at>UTC_TIMESTAMP(3)',
        [id, invite.email, inviteId],
      );
      if (latest)
        fail(409, 'INVITE_PENDING', '더 최근의 초대를 확인해 주세요.');
      await this.service.reserveDelivery(db, id, user.id, [invite.email]);
      await write(
        db,
        'UPDATE admin_invitations SET revoked_at=UTC_TIMESTAMP(3),revoked_by=?,token_cipher=NULL,resend_request_id=? WHERE id=?',
        [user.id, b.requestId, inviteId],
      );
      await this.service.invitation(db, id, invite.batch_id, invite.email);
      await this.service.audit(
        db,
        id,
        user.id,
        null,
        'invite-resend',
        { inviteId },
        b.requestId,
      );
      return { ok: true };
    });
    void this.service.deliver();
    return result;
  }
  @Delete('companies/:id/admin-invitations/:inviteId') async revoke(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('inviteId') inviteId: string,
  ) {
    await this.identity.mutation(req);
    return transaction(this.identity.db, async (db) => {
      const { user } = await this.service.owner(req, db, id);
      const [invite] = await rows<Invitation>(
        db,
        'SELECT * FROM admin_invitations WHERE company_id=? AND id=? FOR UPDATE',
        [id, parse(uuid, inviteId)],
      );
      if (!invite || invite.accepted_at)
        fail(409, 'INVITE_USED', '이미 처리된 초대예요.');
      await write(
        db,
        'UPDATE admin_invitations SET revoked_at=UTC_TIMESTAMP(3),revoked_by=?,token_cipher=NULL WHERE id=?',
        [user.id, inviteId],
      );
      await this.service.audit(db, id, user.id, null, 'invite-revoke', {
        inviteId,
      });
      return { ok: true };
    });
  }
  @Get('admin-invitations/:secret') async inspect(
    @Param('secret') secret: string,
  ) {
    parse(tokenSchema, secret);
    const [invite] = await rows<
      Invitation & { company: string; existingAccount: number }
    >(
      this.identity.db,
      'SELECT i.id,i.company_id,i.email,i.expires_at,i.accepted_at,i.revoked_at,c.name AS company,EXISTS(SELECT 1 FROM users u WHERE u.email=i.email) AS existingAccount FROM admin_invitations i JOIN companies c ON c.id=i.company_id WHERE i.token_hash=?',
      [digest(secret)],
    );
    if (!invite) fail(404, 'INVITE_INVALID', '초대 링크를 확인해 주세요.');
    const state = invite.revoked_at
      ? 'revoked'
      : invite.accepted_at
        ? 'accepted'
        : new Date(invite.expires_at + 'Z').getTime() <= Date.now()
          ? 'expired'
          : 'pending';
    return {
      companyId: invite.company_id,
      company: invite.company,
      email: invite.email,
      existingAccount: !!invite.existingAccount,
      state,
    };
  }
  @Post('admin-invitations/:secret/accept') async accept(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('secret') secret: string,
    @Body() input: unknown,
  ) {
    parse(tokenSchema, secret);
    await this.identity.mutation(req);
    await this.identity.throttle(req);
    const b = parse(
      z
        .object({
          password: password.optional(),
          passwordConfirmation: z.string().max(128).optional(),
          agreements: agreements.optional(),
        })
        .strict(),
      input,
    );
    const signed = await this.identity.user(req);
    const hash = !signed && b.password ? await hashPassword(b.password) : null;
    const result = await transaction(this.identity.db, async (db) => {
      const [anchor] = await rows<{ company_id: string }>(
        db,
        'SELECT company_id FROM admin_invitations WHERE token_hash=?',
        [digest(secret)],
      );
      if (!anchor) fail(404, 'INVITE_INVALID', '초대 링크를 확인해 주세요.');
      const company = await this.service.company(db, anchor.company_id);
      const [invite] = await rows<Invitation>(
        db,
        'SELECT * FROM admin_invitations WHERE token_hash=? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>UTC_TIMESTAMP(3) FOR UPDATE',
        [digest(secret)],
      );
      if (!invite)
        fail(410, 'INVITE_UNAVAILABLE', '만료되었거나 사용된 초대예요.');
      let userId = signed?.id;
      if (signed && signed.email !== invite.email)
        fail(
          403,
          'INVITE_EMAIL_MISMATCH',
          '초대받은 이메일로 로그인해 주세요.',
        );
      if (!userId) {
        const [existing] = await rows(
          db,
          'SELECT id FROM users WHERE email=?',
          [invite.email],
        );
        if (existing)
          fail(
            401,
            'LOGIN_REQUIRED',
            '기존 계정으로 로그인한 뒤 수락해 주세요.',
          );
        if (!hash || b.password !== b.passwordConfirmation || !b.agreements)
          fail(
            400,
            'ACCOUNT_REQUIRED',
            '비밀번호 확인과 필수 동의가 필요해요.',
          );
        userId = randomUUID();
        await write(
          db,
          "INSERT INTO users(id,email,name,password_hash,email_verified_at) VALUES (?,?,'회사 관리자',?,UTC_TIMESTAMP(3))",
          [userId, invite.email, hash],
        );
        await write(
          db,
          'INSERT INTO account_agreements(user_id,terms_version,privacy_version) VALUES (?,?,?)',
          [userId, b.agreements.terms, b.agreements.privacy],
        );
      }
      await this.service.join(db, company, invite, userId);
      return {
        companyId: company.id,
        session: await this.identity.session(db, req, userId),
      };
    });
    this.identity.setSession(res, result.session);
    return { companyId: result.companyId, csrfToken: result.session.csrfToken };
  }
  @Post('admin-invitations/:secret/claim')
  @HttpCode(200)
  async claim(
    @Req() req: Request,
    @Param('secret') secret: string,
    @Body() input: unknown,
  ) {
    parse(tokenSchema, secret);
    await this.identity.mutation(req);
    await this.identity.throttle(req);
    parse(z.object({}).strict(), input);
    const user = await this.signedUser(req);
    await transaction(this.identity.db, async (db) => {
      const { invite } = await this.service.pendingInvitation(
        db,
        'token_hash',
        digest(secret),
      );
      if (invite.email !== user.email)
        fail(
          403,
          'INVITE_EMAIL_MISMATCH',
          '초대받은 이메일로 로그인해 주세요.',
        );
      // Holding the mailed link proves control of the invited address.
      await write(
        db,
        'UPDATE users SET email_verified_at=COALESCE(email_verified_at,UTC_TIMESTAMP(3)) WHERE id=?',
        [user.id],
      );
    });
    return { claimed: true };
  }
  @Get('auth/invitations') async invitations(@Req() req: Request) {
    const user = await this.signedUser(req);
    const pending = await rows<{
      id: string;
      companyId: string;
      company: string;
      expiresAt: string;
    }>(
      this.identity.db,
      'SELECT i.id,i.company_id AS companyId,c.name AS company,i.expires_at AS expiresAt FROM admin_invitations i JOIN companies c ON c.id=i.company_id JOIN users u ON u.email=i.email WHERE u.id=? AND u.email_verified_at IS NOT NULL AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>UTC_TIMESTAMP(3) AND c.policy_version=2 AND (c.owner_user_id IS NULL OR c.owner_user_id<>u.id) AND NOT EXISTS(SELECT 1 FROM memberships m WHERE m.company_id=c.id AND m.user_id=u.id AND m.is_administrator=TRUE) ORDER BY i.created_at,i.id',
      [user.id],
    );
    return {
      invitations: pending.map((i) => ({
        ...i,
        expiresAt: new Date(i.expiresAt + 'Z').toISOString(),
      })),
    };
  }
  @Post('auth/invitations/:inviteId/accept')
  @HttpCode(200)
  async acceptListed(
    @Req() req: Request,
    @Param('inviteId') inviteId: string,
    @Body() input: unknown,
  ) {
    parse(uuid, inviteId);
    await this.identity.mutation(req);
    await this.identity.throttle(req);
    parse(z.object({}).strict(), input);
    const user = await this.signedUser(req);
    return transaction(this.identity.db, async (db) => {
      const { company, invite } = await this.service.pendingInvitation(
        db,
        'id',
        inviteId,
        user.email,
      );
      const [account] = await rows<{ verified: string | null }>(
        db,
        'SELECT email_verified_at AS verified FROM users WHERE id=? FOR UPDATE',
        [user.id],
      );
      if (!account?.verified)
        fail(
          403,
          'EMAIL_UNVERIFIED',
          '초대 메일의 링크로 이메일을 먼저 확인해 주세요.',
        );
      await this.service.join(db, company, invite, user.id);
      return { companyId: company.id };
    });
  }
  private async signedUser(req: Request) {
    const user = await this.identity.user(req);
    if (!user) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    return user;
  }
  @Patch('companies/:id/administrators/:userId/employee-access') async access(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z
        .object({
          enabled: z.boolean(),
          role: z.enum(['leader', 'member']).optional(),
          teamId: uuid.nullable().optional(),
          teamName: name.optional(),
          spaceIds: z.array(uuid).max(200).optional(),
          version,
        })
        .strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      const { user } = await this.service.owner(req, db, id),
        member = await this.service.member(db, id, userId);
      if (!member.is_administrator || member.status !== 'active')
        fail(400, 'INVALID_ADMIN', '활성 관리자를 선택해 주세요.');
      if (member.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '권한이 변경됐어요. 다시 확인해 주세요.');
      const role = b.enabled ? (b.role ?? 'member') : null;
      if (b.enabled && !b.spaceIds)
        fail(400, 'SPACES_REQUIRED', '참여 스페이스를 확인해 주세요.');
      const teamId = b.enabled ? await this.resolveTeam(db, id, b) : null;
      if (role === 'leader' && !teamId)
        fail(400, 'TEAM_REQUIRED', '팀장이 담당할 팀을 선택해 주세요.');
      const previousSpaces = await rows<{ id: string }>(
        db,
        'SELECT s.id FROM spaces s JOIN space_memberships sm ON sm.space_id=s.id WHERE s.company_id=? AND sm.user_id=? AND s.deleted_at IS NULL',
        [id, userId],
      );
      if (b.enabled) await this.service.spaces(db, id, userId, b.spaceIds!);
      await write(
        db,
        'UPDATE memberships SET employee_enabled=?,employee_role=?,role=?,team_id=?,version=version+1 WHERE id=?',
        [b.enabled, role, role ?? 'admin', teamId, member.id],
      );
      await this.service.audit(db, id, user.id, userId, 'employee-access', {
        before: {
          enabled: member.employee_enabled,
          role: member.employee_role,
          teamId: member.team_id,
          spaceIds: previousSpaces.map((s) => s.id),
        },
        after: { ...b, teamId },
      });
      return { ok: true, version: b.version + 1 };
    });
  }
  @Patch('companies/:id/administrators/:userId/status') async adminStatus(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z.object({ status: z.enum(['active', 'disabled']), version }).strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      const { user } = await this.service.owner(req, db, id),
        member = await this.service.member(db, id, userId);
      if (!member.is_administrator || member.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '관리자 상태를 다시 확인해 주세요.');
      await write(
        db,
        'UPDATE memberships SET status=?,version=version+1 WHERE id=?',
        [b.status, member.id],
      );
      await this.service.audit(
        db,
        id,
        user.id,
        userId,
        'administrator-status',
        { before: member.status, after: b.status },
      );
      return { ok: true };
    });
  }
  async checkTeam(db: Sql, id: string, teamId: string | null) {
    if (
      teamId &&
      !(
        await rows(db, 'SELECT id FROM teams WHERE id=? AND company_id=?', [
          teamId,
          id,
        ])
      ).length
    )
      fail(400, 'INVALID_TEAM', '회사에 속한 팀을 선택해 주세요.');
  }
  async resolveTeam(
    db: Sql,
    id: string,
    input: { teamId?: string | null; teamName?: string },
  ) {
    if (input.teamId && input.teamName)
      fail(400, 'INVALID_TEAM', '기존 팀과 새 팀 중 하나를 선택해 주세요.');
    if (input.teamName) return this.identity.team(db, id, input.teamName);
    await this.checkTeam(db, id, input.teamId ?? null);
    return input.teamId ?? null;
  }
  @Get('companies/:id/employee-management') async employees(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    const q = parse(pageQuery, req.query);
    return transaction(this.identity.db, async (db) => {
      await this.service.company(db, id);
      await this.identity.membership(req, id, true, db);
      const items = await rows<{ id: string }>(
        db,
        `SELECT ${memberFields} FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.company_id=? AND m.is_administrator=FALSE AND m.employee_role IN ('leader','member') AND m.user_id>? AND (LOCATE(?,u.name)>0 OR LOCATE(?,u.email)>0) ORDER BY m.user_id LIMIT ?`,
        [id, cursor(q.cursor), q.q, q.q, q.limit + 1],
      );
      const assignments = await rows<{ userId: string; spaceId: string }>(
        db,
        'SELECT sm.user_id AS userId,sm.space_id AS spaceId FROM space_memberships sm JOIN spaces s ON s.id=sm.space_id WHERE s.company_id=? AND s.deleted_at IS NULL',
        [id],
      );
      return {
        ...page(
          items.map((m) => ({
            ...m,
            spaceIds: assignments
              .filter((a) => a.userId === m.id)
              .map((a) => a.spaceId),
          })),
          q.limit,
        ),
        teams: await rows(db, 'SELECT id,name FROM teams WHERE company_id=?', [
          id,
        ]),
      };
    });
  }
  @Patch('companies/:id/employees/:userId') async employee(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z
        .object({
          role: z.enum(['leader', 'member']).optional(),
          teamId: uuid.nullable().optional(),
          teamName: name.optional(),
          status: z.enum(['active', 'disabled']).optional(),
          version,
        })
        .strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      const company = await this.service.company(db, id);
      const user = await this.identity.membership(req, id, true, db),
        member = await this.service.member(db, id, userId);
      if (
        member.is_administrator ||
        company.owner_user_id === userId ||
        !['leader', 'member'].includes(member.role)
      )
        fail(403, 'EMPLOYEE_REQUIRED', '일반 사원만 변경할 수 있어요.');
      if (member.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '구성원 정보를 다시 확인해 주세요.');
      if (b.status === undefined && b.role === undefined)
        fail(400, 'CHANGE_REQUIRED', '변경할 역할이나 상태를 선택해 주세요.');
      if (b.role && member.status !== 'active')
        fail(400, 'INACTIVE_MEMBER', '사원을 먼저 활성화해 주세요.');
      const role = b.role ?? member.role;
      const teamId = b.role
        ? await this.resolveTeam(db, id, b)
        : member.team_id;
      if (b.role === 'leader' && !teamId)
        fail(400, 'TEAM_REQUIRED', '팀장의 팀을 선택해 주세요.');
      await write(
        db,
        'UPDATE memberships SET role=?,employee_role=?,team_id=?,status=?,version=version+1 WHERE id=?',
        [role, role, teamId, b.status ?? member.status, member.id],
      );
      await this.service.audit(
        db,
        id,
        user.id,
        userId,
        b.status ? 'employee-status' : 'employee-role',
        {
          before: {
            role: member.role,
            teamId: member.team_id,
            status: member.status,
          },
          after: { role, teamId, status: b.status ?? member.status },
        },
      );
      return { ok: true };
    });
  }
  @Post('companies/:id/employees/:userId/space-transfers') async transfer(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Body() input: unknown,
  ) {
    await this.identity.mutation(req);
    const b = parse(
      z
        .object({
          fromSpaceId: uuid.nullable(),
          toSpaceId: uuid,
          version,
          requestId: uuid,
        })
        .strict(),
      input,
    );
    return transaction(this.identity.db, async (db) => {
      await this.service.company(db, id);
      const user = await this.identity.membership(req, id, true, db),
        member = await this.service.member(db, id, userId);
      const [old] = await rows<{ detail_json: { request: unknown } }>(
        db,
        'SELECT detail_json FROM company_permission_audit WHERE company_id=? AND actor_user_id=? AND request_id=?',
        [id, user.id, b.requestId],
      );
      if (old) {
        if (!isDeepStrictEqual(old.detail_json.request, { ...b, userId }))
          fail(409, 'REQUEST_CONFLICT', '요청이 변경됐어요.');
        return { ok: true };
      }
      if (
        member.is_administrator ||
        !['leader', 'member'].includes(member.role) ||
        member.status !== 'active'
      )
        fail(403, 'EMPLOYEE_REQUIRED', '일반 활성 사원만 이동할 수 있어요.');
      if (member.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '구성원 정보를 다시 확인해 주세요.');
      const assigned = await rows<{ id: string }>(
        db,
        'SELECT s.id FROM spaces s JOIN space_memberships sm ON sm.space_id=s.id WHERE sm.user_id=? AND s.company_id=? AND s.deleted_at IS NULL',
        [userId, id],
      );
      if (b.fromSpaceId && !assigned.some((s) => s.id === b.fromSpaceId))
        fail(
          400,
          'INVALID_SOURCE',
          '현재 참여 중인 출발 스페이스를 선택해 주세요.',
        );
      await this.service.spaces(db, id, userId, [
        ...assigned.map((s) => s.id).filter((s) => s !== b.fromSpaceId),
        b.toSpaceId,
      ]);
      await write(db, 'UPDATE memberships SET version=version+1 WHERE id=?', [
        member.id,
      ]);
      await this.service.audit(
        db,
        id,
        user.id,
        userId,
        'space-transfer',
        {
          request: { ...b, userId },
          before: assigned.map((s) => s.id),
          after: [
            ...new Set([
              ...assigned.map((s) => s.id).filter((s) => s !== b.fromSpaceId),
              b.toSpaceId,
            ]),
          ],
        },
        b.requestId,
      );
      return { ok: true };
    });
  }
}
