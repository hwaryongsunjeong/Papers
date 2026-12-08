import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { api, ApiError } from '@/lib/api/client';
import { followCursor, withParam } from '@/lib/api/pagination';
import { apiKey } from '@/lib/api/query-client';
import { privateQueryOptions } from '@/lib/api/query-options';
import {
  companySpacesSchema,
  rosterPageSchema,
  type MemberForm,
  type Person,
  type Roster,
  type RosterMode,
} from '@/features/company/schemas/roster';
import { isExpired, rosterPath } from '@/features/company/utils/roster';

/** 구성원과 초대는 커서가 따로 있어서, 첫 페이지 뒤로 각각 끝까지 따라간다. */
async function fetchRoster(
  path: string,
  signal?: AbortSignal,
): Promise<Roster> {
  const base = path + '?limit=100';
  const read = (url: string) =>
    api('identity', url, { signal, schema: rosterPageSchema });
  const first = await read(base);
  const items = await followCursor(first, {
    cursorOf: (page) => page.nextCursor,
    itemsOf: (page) => page.items,
    read: (cursor) => read(withParam(base, 'cursor', cursor)),
  });
  const invites = await followCursor(first, {
    cursorOf: (page) => page.invitesNextCursor,
    itemsOf: (page) => page.invites,
    read: (cursor) => read(withParam(base, 'inviteCursor', cursor)),
  });
  return {
    ...first,
    items,
    invites: invites.map((invite) => ({
      ...invite,
      expired: isExpired(invite.expiresAt),
    })),
  };
}

export const rosterKey = (
  userId: string,
  companyId: string,
  mode: RosterMode,
) => apiKey(userId, 'identity', rosterPath(companyId, mode));

export const rosterQueryOptions = (
  userId: string,
  companyId: string,
  mode: RosterMode,
) =>
  queryOptions({
    queryKey: rosterKey(userId, companyId, mode),
    queryFn: ({ signal }) => fetchRoster(rosterPath(companyId, mode), signal),
    // 초대 발송 상태가 바뀌므로 화면이 보이는 동안만 15초마다 다시 받는다.
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
    retry: false,
  });

export const companySpacesQueryOptions = (userId: string, companyId: string) =>
  privateQueryOptions({
    userId,
    service: 'identity',
    path: '/companies/' + companyId + '/spaces',
    schema: companySpacesSchema,
  });

const currentAccountSchema = z.object({
  user: z.object({ id: z.string() }).nullable(),
  csrfToken: z.string(),
});

export type RosterRequest = {
  url: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
};

/**
 * 회사 관리 쓰기는 보내기 직전에 계정을 다시 확인한다.
 * 다른 탭에서 계정이 바뀌었으면 보내지 않고, 최신 CSRF 토큰으로 보낸다.
 */
export async function sendAsAccount<T = unknown>(
  accountId: string,
  request: RosterRequest,
  schema?: z.ZodType<T>,
) {
  const current = await api('identity', '/auth/me', {
    schema: currentAccountSchema,
  });
  if (current.user?.id !== accountId)
    throw new Error('계정이 변경됐어요. 페이지를 새로고침해 주세요.');
  return api<T>('identity', request.url, {
    method: request.method,
    body: request.body,
    csrf: current.csrfToken,
    ...(schema ? { schema } : {}),
  });
}

export const conflictMessage =
  '정보가 변경됐어요. 최신 목록을 확인한 뒤 다시 선택해 주세요.';

export function isConflict(error: unknown) {
  return error instanceof ApiError && error.status === 409;
}

export function inviteBatchRequest(
  companyId: string,
  emails: string[],
  requestId: string,
): RosterRequest {
  return {
    url: '/companies/' + companyId + '/admin-invitation-batches',
    method: 'POST',
    body: { emails, requestId },
  };
}

export function inviteActionRequest(
  companyId: string,
  inviteId: string,
  action: 'resend' | 'revoke',
  requestId: string | null,
): RosterRequest {
  const url = '/companies/' + companyId + '/admin-invitations/' + inviteId;
  return action === 'resend'
    ? { url: url + '/resend', method: 'POST', body: { requestId } }
    : { url, method: 'DELETE' };
}

/** 구성원 편집 대화상자의 동작별 요청 */
export function memberRequest({
  companyId,
  mode,
  action,
  person,
  form,
  teamChoice,
  requestId,
}: {
  companyId: string;
  mode: RosterMode;
  action: 'access' | 'role' | 'move' | 'status';
  person: Person;
  form: MemberForm;
  teamChoice: string;
  requestId: string | null;
}): RosterRequest {
  const path = '/companies/' + companyId;
  const team =
    teamChoice === 'new'
      ? { teamName: form.teamName }
      : { teamId: teamChoice || null };
  if (action === 'status')
    return {
      url:
        mode === 'administrators'
          ? path + '/administrators/' + person.id + '/status'
          : path + '/employees/' + person.id,
      method: 'PATCH',
      body: {
        status: person.status === 'active' ? 'disabled' : 'active',
        version: person.version,
      },
    };
  if (action === 'move')
    return {
      url: path + '/employees/' + person.id + '/space-transfers',
      method: 'POST',
      body: {
        fromSpaceId: form.from || null,
        toSpaceId: form.to,
        version: person.version,
        requestId,
      },
    };
  if (mode === 'administrators') {
    const enabled = action === 'role' || !person.employeeEnabled;
    return {
      url: path + '/administrators/' + person.id + '/employee-access',
      method: 'PATCH',
      body: {
        enabled,
        ...(enabled ? { role: form.role, ...team, spaceIds: form.spaces } : {}),
        version: person.version,
      },
    };
  }
  return {
    url: path + '/employees/' + person.id,
    method: 'PATCH',
    body: { role: form.role, ...team, version: person.version },
  };
}
