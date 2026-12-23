import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

afterEach(() => {
  vi.unstubAllGlobals();
});
it('서비스팀 세션이 없으면 합성 로그도 반환하지 않는다', async () => {
  const url = 'https://paperbird.cloud/learning-sample';
  expect((await GET(new NextRequest(url))).status).toBe(303);
  const user = {
    id: '649376c8-853c-4ead-8f62-01f4aed1cad7',
    login_id: 'staff@example.invalid',
    name: '직원',
    role: 'STAFF',
    department_key: 'lab',
    is_active: true,
    must_change_password: false,
    created_at: '2026-12-22T00:00:00.000Z',
    version: 1,
  };
  vi.stubGlobal('fetch', async () =>
    Response.json({ user, csrf_token: 'x'.repeat(32) }),
  );
  const request = new NextRequest(url, {
    headers: { cookie: 'pb_session=sample' },
  });
  expect((await GET(request)).status).toBe(403);
  user.department_key = 'service';
  const response = await GET(request);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect((await response.json()).total).toBe(100000);
});
