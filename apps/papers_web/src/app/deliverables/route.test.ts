import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { GET } from './route';
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it('공개 도메인에서는 직원 세션이나 Identity 호출 없이 산출물을 반환한다', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  vi.mocked(readFile).mockResolvedValue('<h1>Papers</h1>');
  const r = await GET(new NextRequest('https://deliverables.paperbird.cloud/'));
  expect(r.status).toBe(200);
  expect(await r.text()).toBe('<h1>Papers</h1>');
  expect(fetcher).not.toHaveBeenCalled();
  expect(r.headers.get('content-type')).toContain('text/html');
});
it('기존 산출물 주소는 고정된 공개 도메인으로 이동한다', async () => {
  const r = await GET(
    new NextRequest('https://paperbird.cloud/deliverables', {
      headers: { 'x-forwarded-host': 'other.invalid' },
    }),
  );
  expect(r.headers.get('location')).toBe(
    'https://deliverables.paperbird.cloud/',
  );
  expect(readFile).not.toHaveBeenCalled();
});
it('다른 사이트에서 산출물을 제공하지 않는다', async () => {
  expect(
    (
      await GET(
        new NextRequest('https://storybook.paperbird.cloud/deliverables'),
      )
    ).status,
  ).toBe(404);
});
