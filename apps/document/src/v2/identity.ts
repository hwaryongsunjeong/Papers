import { Injectable } from '@nestjs/common';
import {
  authSessionSchema,
  departmentKeySchema,
  identityRoleSchema,
} from '@papers/schemas';
import { equal, fail, origin } from '@papers/server';
import type { Request } from 'express';
import { z } from 'zod';
const peopleSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string().min(1).max(40),
      role: identityRoleSchema,
      department_key: departmentKeySchema.nullable(),
      is_active: z.boolean(),
      notification_preferences: z.object({
        review: z.boolean(),
        comments: z.boolean(),
      }),
    }),
  ),
});
@Injectable()
export class IdentityV2 {
  async session(req: Request) {
    let response: Response;
    try {
      response = await fetch(
        (process.env.IDENTITY_URL ?? 'http://127.0.0.1:4010') + '/v2/auth/me',
        {
          headers: { cookie: req.headers.cookie ?? '' },
          signal: AbortSignal.timeout(5000),
          redirect: 'error',
          cache: 'no-store',
        },
      );
    } catch {
      fail(503, 'IDENTITY_UNAVAILABLE', '계정 서비스에 연결할 수 없습니다.');
    }
    if (response.status === 401)
      fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    if (!response.ok)
      fail(503, 'IDENTITY_UNAVAILABLE', '권한을 확인할 수 없습니다.');
    let session;
    try {
      session = authSessionSchema.parse(await response.json());
    } catch {
      fail(503, 'IDENTITY_UNAVAILABLE', '계정 응답을 확인할 수 없습니다.');
    }
    if (session.user.must_change_password)
      fail(403, 'PASSWORD_CHANGE_REQUIRED', '먼저 비밀번호를 변경해 주세요.');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      origin(req);
      if (!equal(req.get('x-csrf-token') ?? '', session.csrf_token))
        fail(403, 'CSRF_INVALID', '페이지를 새로고침한 뒤 다시 시도해 주세요.');
    }
    return session.user;
  }
  async people(ids: string[]) {
    if (!ids.length) return [];
    return this.internalPeople('ids=' + encodeURIComponent(ids.join(',')));
  }
  async departmentLeads(department: string) {
    return this.internalPeople(
      'department_key=' + encodeURIComponent(department) + '&role=LEAD',
    );
  }
  private async internalPeople(query: string) {
    const base = process.env.IDENTITY_INTERNAL_URL;
    if (!base)
      fail(
        503,
        'IDENTITY_UNAVAILABLE',
        '구성원 확인 서비스가 준비되지 않았습니다.',
      );
    try {
      // No employee cookie on internal calls. Production URL must be protected by mesh mTLS policy.
      const response = await fetch(base + '/internal/v2/users?' + query, {
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
        cache: 'no-store',
      });
      if (!response.ok) throw new Error();
      return peopleSchema.parse(await response.json()).items;
    } catch {
      fail(503, 'IDENTITY_UNAVAILABLE', '구성원 정보를 확인할 수 없습니다.');
    }
  }
}
