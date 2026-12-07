import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import {
  equal,
  origin,
  fail,
  type Principal,
  type Member,
} from '@papers/server';
export function canUseDocuments(space: {
  role: string;
  employeeEnabled?: boolean | number;
}) {
  return (
    space.role !== 'admin' &&
    space.employeeEnabled !== false &&
    space.employeeEnabled !== 0
  );
}
@Injectable()
export class IdentityGateway {
  private readonly base = process.env.IDENTITY_URL ?? 'http://127.0.0.1:4010';
  private async get(req: Request, path: string) {
    let response: globalThis.Response;
    try {
      response = await fetch(this.base + path, {
        headers: { cookie: req.headers.cookie ?? '' },
        signal: AbortSignal.timeout(5000),
        redirect: 'error',
        cache: 'no-store',
      });
    } catch {
      fail(503, 'IDENTITY_UNAVAILABLE', '계정 서비스에 연결할 수 없습니다.');
    }
    if (response.status === 401)
      fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    if (response.status === 404 || response.status === 403)
      fail(404, 'RESOURCE_NOT_FOUND', '접근할 수 없는 항목입니다.');
    if (!response.ok)
      fail(503, 'IDENTITY_UNAVAILABLE', '권한을 확인할 수 없습니다.');
    return response.json();
  }
  async session(req: Request) {
    const result = (await this.get(req, '/v1/auth/me')) as Principal;
    if (!result.user) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      origin(req);
      if (
        !req.get('x-csrf-token') ||
        !equal(req.get('x-csrf-token')!, result.csrfToken)
      )
        fail(403, 'CSRF_INVALID', '페이지를 새로고침해 주세요.');
    }
    return result;
  }
  async principal(req: Request, spaceId: string) {
    const result = (await this.get(
      req,
      '/v1/auth/me?spaceId=' + encodeURIComponent(spaceId),
    )) as Principal;
    if (!result.user) fail(401, 'UNAUTHENTICATED', '로그인이 필요합니다.');
    if (!result.space || result.space.id !== spaceId)
      fail(404, 'SPACE_NOT_FOUND', '스페이스를 찾을 수 없습니다.');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      origin(req);
      if (
        !req.get('x-csrf-token') ||
        !equal(req.get('x-csrf-token')!, result.csrfToken)
      )
        fail(403, 'CSRF_INVALID', '페이지를 새로고침한 뒤 다시 시도해 주세요.');
    }
    return result as Principal & { space: NonNullable<Principal['space']> };
  }
  async member(req: Request, companyId: string, spaceId: string, id: string) {
    const member = (await this.get(
      req,
      `/v1/companies/${companyId}/members/${id}`,
    )) as Member & { spaceIds: string[] };
    if (
      member.status !== 'active' ||
      !canUseDocuments(member) ||
      !member.spaceIds.includes(spaceId)
    )
      fail(
        400,
        'INVALID_DOCUMENT_MEMBER',
        '스페이스의 활성 업무 구성원을 선택해 주세요.',
      );
    return member;
  }
}
