import { retire } from './retirement.js';
import { Injectable } from '@nestjs/common';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { z } from 'zod';
import {
  createUserResponseSchema,
  resetPasswordResponseSchema,
  usersResponseSchema,
  type CreateUserRequest,
  type DeleteUserRequest,
  type UpdateUserRequest,
  type UsersQuery,
} from '@papers/schemas';
import { digest, fail, rows, write, type Sql } from '@papers/server';
import { hashPassword } from '../../auth.js';
import { AuthService, publicUser } from './auth.service.js';
import type { UserRow } from './auth.repository.js';

export function temporaryPassword() {
  const groups = [
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
    '23456789',
    '!@#$%*-_',
  ];
  const all = groups.join('');
  const chars = groups.map((group) => group[randomInt(group.length)]);
  while (chars.length < 12) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

@Injectable()
export class UsersService {
  constructor(private readonly auth: AuthService) {}

  async admin(req: Request) {
    const principal = await this.auth.principal(req);
    if (principal.user.role !== 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자만 사용할 수 있습니다.');
    return principal;
  }

  async list(req: Request, query: UsersQuery) {
    await this.admin(req);
    const where: string[] = ['deleted_at IS NULL'];
    const params: (string | number)[] = [];
    for (const [column, value] of [
      ['dept_key', query.department_key],
      ['role', query.role],
      [
        'is_active',
        query.is_active === undefined
          ? undefined
          : Number(query.is_active === 'true'),
      ],
    ] as const) {
      if (value !== undefined) {
        where.push(`${column}=?`);
        params.push(value);
      }
    }
    if (query.q) {
      where.push('(LOCATE(?,name)>0 OR LOCATE(?,login_id)>0)');
      params.push(query.q, query.q);
    }
    if (query.cursor) {
      const id = Buffer.from(query.cursor, 'base64url').toString();
      if (
        !z.uuid().safeParse(id).success ||
        Buffer.from(id).toString('base64url') !== query.cursor
      )
        fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
      where.push('id>?');
      params.push(id);
    }
    // DEFAULT: stable UUID order until a product-specific user sort is agreed.
    const found = await rows<UserRow>(
      this.auth.repository.db,
      `SELECT * FROM app_user ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id LIMIT ${query.limit + 1}`,
      params,
    );
    const page = found.slice(0, query.limit);
    return usersResponseSchema.parse({
      items: page.map(publicUser),
      next_cursor:
        found.length > query.limit
          ? Buffer.from(page.at(-1)!.id).toString('base64url')
          : null,
    });
  }

  private async mutate<T>(
    req: Request,
    operation: string,
    input: unknown,
    action: (
      db: Sql,
      priorId: string | undefined,
      actorId: string,
    ) => Promise<{ response: T; id: string }>,
  ) {
    const principal = await this.admin(req);
    this.auth.checkCsrf(req, principal.raw);
    const key = z.uuid().safeParse(req.get('Idempotency-Key'));
    if (!key.success)
      fail(400, 'INVALID_INPUT', 'Idempotency-Key UUID가 필요합니다.');
    const secret = process.env.IDENTITY_IDEMPOTENCY_HMAC_KEY;
    if (!secret || secret.length < 32)
      fail(503, 'SERVICE_UNAVAILABLE', '계정 관리 설정을 확인해 주세요.');
    const hash = createHmac('sha256', secret)
      .update(JSON.stringify(input))
      .digest('hex');
    return this.auth.repository.transaction(async (db) => {
      // All administrator mutations serialize on the actor; logout/reset races recheck the session.
      const actor = await this.auth.repository.lockUser(db, principal.user.id);
      const session = await this.auth.repository.session(
        digest(principal.raw),
        db,
      );
      if (!session) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
      if (!actor || actor.role !== 'ADMIN')
        fail(403, 'FORBIDDEN', '관리자만 사용할 수 있습니다.');
      if (actor.must_change_password)
        fail(403, 'PASSWORD_CHANGE_REQUIRED', '먼저 비밀번호를 변경해 주세요.');
      const [prior] = await rows<{
        request_hash: string;
        response_reference: string;
      }>(
        db,
        'SELECT request_hash,response_reference FROM idempotency_record WHERE actor_user_id=? AND operation=? AND idempotency_key=? FOR UPDATE',
        [actor.id, operation, key.data],
      );
      if (prior && prior.request_hash !== hash)
        fail(
          409,
          'IDEMPOTENCY_CONFLICT',
          '같은 요청 키로 다른 내용을 보낼 수 없습니다.',
        );
      const result = await action(db, prior?.response_reference, actor.id);
      if (!prior) {
        // DEFAULT: record the proposed 24h horizon, but do not purge/re-execute until retention is agreed.
        await write(
          db,
          "INSERT INTO idempotency_record (actor_user_id,operation,idempotency_key,request_hash,status,response_status,response_reference,expires_at) VALUES (?,?,?,?,'completed',?,?,TIMESTAMPADD(HOUR,24,UTC_TIMESTAMP(3)))",
          [
            actor.id,
            operation,
            key.data,
            hash,
            operation === 'users.create' ? 201 : 200,
            result.id,
          ],
        );
      }
      return result.response;
    });
  }

  async create(req: Request, input: CreateUserRequest) {
    return this.mutate(req, 'users.create', input, async (db, priorId) => {
      if (priorId) {
        const user = await this.auth.repository.lockUser(db, priorId);
        if (!user) fail(404, 'NOT_FOUND', '계정을 찾을 수 없습니다.');
        return {
          id: priorId,
          response: createUserResponseSchema.parse({
            user: publicUser(user),
            temporary_password: null,
          }),
        };
      }
      const password = temporaryPassword();
      const id = randomUUID();
      try {
        await write(
          db,
          'INSERT INTO app_user (id,name,login_id,role,dept_key,password_hash,must_change_password) VALUES (?,?,?,?,?,?,1)',
          [
            id,
            input.name,
            input.login_id,
            input.role,
            input.department_key,
            await hashPassword(password),
          ],
        );
      } catch (error) {
        if ((error as { code?: string }).code === 'ER_DUP_ENTRY')
          fail(409, 'LOGIN_ID_TAKEN', '이미 사용 중인 이메일입니다.');
        throw error;
      }
      const user = await this.auth.repository.lockUser(db, id);
      return {
        id,
        response: createUserResponseSchema.parse({
          user: publicUser(user!),
          temporary_password: password,
        }),
      };
    });
  }

  private async withTarget<T>(
    req: Request,
    id: string,
    version: number,
    action: (db: Sql, user: UserRow, actor: UserRow) => Promise<T>,
  ) {
    const principal = await this.admin(req);
    this.auth.checkCsrf(req, principal.raw);
    return this.auth.repository.transaction(async (db) => {
      const actor = await this.auth.repository.lockUser(db, principal.user.id);
      const session = await this.auth.repository.session(
        digest(principal.raw),
        db,
      );
      if (!session) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
      if (!actor || actor.role !== 'ADMIN')
        fail(403, 'FORBIDDEN', '관리자만 사용할 수 있습니다.');
      if (actor.must_change_password)
        fail(403, 'PASSWORD_CHANGE_REQUIRED', '먼저 비밀번호를 변경해 주세요.');
      const user =
        id === actor.id ? actor : await this.auth.repository.lockUser(db, id);
      if (!user) fail(404, 'NOT_FOUND', '계정을 찾을 수 없습니다.');
      if (user.version !== version)
        fail(
          409,
          'VERSION_CONFLICT',
          '계정 정보가 변경되었습니다. 목록을 새로 불러온 뒤 다시 수정해 주세요.',
        );
      return action(db, user, actor);
    });
  }
  async remove(req: Request, id: string, input: DeleteUserRequest) {
    return this.withTarget(req, id, input.version, async (db, user, actor) => {
      if (user.id === actor.id || user.role === 'ADMIN')
        fail(403, 'FORBIDDEN', '관리자 계정은 삭제할 수 없습니다.');
      if (user.is_active)
        fail(409, 'ACCOUNT_ACTIVE', '먼저 계정을 비활성화해 주세요.');
      if (input.confirm_login_id !== user.login_id.toLowerCase())
        fail(400, 'CONFIRMATION_MISMATCH', '계정 이메일이 일치하지 않습니다.');
      if (!(await retire(db, id, actor.id)))
        fail(409, 'VERSION_CONFLICT', '계정 상태를 다시 확인해 주세요.');
    });
  }
  async update(req: Request, id: string, input: UpdateUserRequest) {
    return this.withTarget(req, id, input.version, async (db, user, actor) => {
      if (id === actor.id && input.is_active === false)
        fail(
          409,
          'OWNER_ACCOUNT',
          '관리자 자신의 계정은 비활성화할 수 없습니다.',
        );
      if (user.expired)
        fail(409, 'ACCOUNT_EXPIRED', '삭제 기한이 지난 계정입니다.');
      const active =
        input.is_active === undefined
          ? user.is_active
          : Number(input.is_active);
      const deadline =
        active || user.role === 'ADMIN'
          ? 'NULL'
          : 'COALESCE(deletion_due_at,TIMESTAMPADD(DAY,30,UTC_TIMESTAMP(3)))';
      await write(
        db,
        `UPDATE app_user SET name=?,is_active=?,deletion_due_at=${deadline},version=version+1 WHERE id=?`,
        [input.name ?? user.name, active, id],
      );
      if (input.is_active === false)
        await write(
          db,
          'UPDATE login_session SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND revoked_at IS NULL',
          [id],
        );
      return publicUser((await this.auth.repository.lockUser(db, id))!);
    });
  }

  async reset(req: Request, id: string) {
    return this.mutate(
      req,
      'users.password-reset',
      { user_id: id },
      async (db, priorId, actorId) => {
        if (priorId)
          return {
            id: priorId,
            response: resetPasswordResponseSchema.parse({
              temporary_password: null,
            }),
          };
        const user = await this.auth.repository.lockUser(db, id);
        if (!user) fail(404, 'NOT_FOUND', '계정을 찾을 수 없습니다.');
        const password = temporaryPassword();
        await write(
          db,
          'UPDATE app_user SET password_hash=?,must_change_password=1,version=version+1 WHERE id=?',
          [await hashPassword(password), id],
        );
        await write(
          db,
          'UPDATE login_session SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND revoked_at IS NULL',
          [id],
        );
        await write(
          db,
          'INSERT INTO password_reset_events (target_user_id,reset_by) VALUES (?,?)',
          [id, actorId],
        );
        return {
          id,
          response: resetPasswordResponseSchema.parse({
            temporary_password: password,
          }),
        };
      },
    );
  }
}
