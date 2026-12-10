import { afterEach, expect, it, vi } from 'vitest';
import {
  createLegacyInvitation,
  claimAdministratorInvitation,
} from './invitations';

afterEach(() => vi.unstubAllGlobals());
it('일괄 초대 요청의 이메일·역할·부서와 재발송 옵션을 보존한다', async () => {
  const fetcher = vi.fn<typeof fetch>(async () =>
    Response.json({ token: 'invite' }),
  );
  vi.stubGlobal('fetch', fetcher);
  const body = {
    email: 'member@example.com',
    role: 'member',
    spaceIds: ['s'],
    replacePending: true,
  };
  await createLegacyInvitation('c', body, 'csrf');
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual(body);
});
it('관리자 초대 수락은 빈 요청 본문을 전송한다', async () => {
  const fetcher = vi.fn<typeof fetch>(
    async () => new Response(null, { status: 204 }),
  );
  vi.stubGlobal('fetch', fetcher);
  await claimAdministratorInvitation('t', {}, 'csrf');
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual({});
});
