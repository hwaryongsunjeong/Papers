import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { GET } from './route';
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));
const session = {
  user: {
    id: '649376c8-853c-4ead-8f62-01f4aed1cad7',
    login_id: 'member@example.invalid',
    name: '팀원',
    role: 'STAFF',
    department_key: 'service',
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-22T00:00:00.000Z',
    version: 1,
  },
  csrf_token: 'x'.repeat(32),
};
const request = (cookie = 'pb_session=demo; other=not-forwarded') =>
  new NextRequest('https://paperbird.cloud/deliverables', {
    headers: { cookie },
  });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe('산출물 접근', () => {
  it('쿠키가 없으면 파일을 읽지 않는다', async () => {
    const response = await GET(request(''));
    expect(response.headers.get('location')).toBe('/login');
    expect(readFile).not.toHaveBeenCalled();
  });
  it.each([
    [401, '/login'],
    [403, '/login'],
    [503, null],
  ] as const)(
    '인증 서비스가 %i이면 본문을 차단한다',
    async (status, location) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status })),
      );
      const response = await GET(request());
      expect(response.status).toBe(location ? 303 : 503);
      expect(response.headers.get('location')).toBe(location);
      expect(readFile).not.toHaveBeenCalled();
    },
  );
  it.each([
    [false, false, '/login'],
    [true, true, '/change-password'],
  ] as const)(
    '비활성화 또는 비밀번호 변경 대상에 대한 제한을 적용한다',
    async (is_active, must_change_password, target) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json({
            ...session,
            user: { ...session.user, is_active, must_change_password },
          }),
        ),
      );
      expect((await GET(request())).headers.get('location')).toBe(target);
      expect(readFile).not.toHaveBeenCalled();
    },
  );
  it('검증된 세션만 HTML을 읽고 캐시를 금지한다', async () => {
    vi.stubEnv('IDENTITY_URL', 'http://identity:4010');
    const fetcher = vi.fn().mockResolvedValue(Response.json(session));
    vi.stubGlobal('fetch', fetcher);
    vi.mocked(readFile).mockResolvedValue('<h1>산출물</h1>');
    const response = await GET(request());
    expect(fetcher.mock.calls[0][0].href).toBe(
      'http://identity:4010/v2/auth/me',
    );
    expect(fetcher.mock.calls[0][1].headers).toEqual({
      Cookie: 'pb_session=demo',
    });
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toBe('<h1>산출물</h1>');
  });
});
