import { afterEach, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { IdentityGateway } from './identity.js';
const req = {
  method: 'GET',
  headers: { cookie: 'pb_session=fixture' },
  get: () => undefined,
} as unknown as Request;
afterEach(() => vi.unstubAllGlobals());
it('권한 서비스가 실패하면 문서 접근을 허용하지 않는다', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  await expect(
    new IdentityGateway().principal(req, 'space'),
  ).rejects.toMatchObject({ response: { code: 'IDENTITY_UNAVAILABLE' } });
});
it('권한을 재사용하지 않고 다음 요청에서 회수된 접근을 차단한다', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ user: { id: 'user' }, space: { id: 'space' } }),
    )
    .mockResolvedValueOnce(Response.json({}, { status: 404 }));
  vi.stubGlobal('fetch', fetcher);
  const gateway = new IdentityGateway();
  expect((await gateway.principal(req, 'space')).user.id).toBe('user');
  await expect(gateway.principal(req, 'space')).rejects.toMatchObject({
    response: { code: 'RESOURCE_NOT_FOUND' },
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});
