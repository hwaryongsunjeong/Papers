import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { GET } from './route';
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));
const get = (...path: string[]) =>
  GET(new NextRequest('https://paperbird.cloud/storybook/?path=/story/demo'), {
    params: Promise.resolve({ path }),
  });
afterEach(() => {
  vi.clearAllMocks();
});
it('공유한 스토리 주소를 유지한다', async () => {
  expect((await get()).headers.get('location')).toBe(
    '/storybook/index.html?path=/story/demo',
  );
});
it.each(['index.html', 'iframe.html', 'index.json'])(
  '세션 없는 %s 요청을 차단한다',
  async (file) => {
    expect((await get(file)).headers.get('location')).toBe('/login');
    expect(readFile).not.toHaveBeenCalled();
  },
);
it.each(['..', '.env', '../private', 'a/b', 'a\\b'])(
  '경로 밖 파일을 열지 않는다 (%s)',
  async (part) => {
    expect((await get(part, 'demo.js')).status).toBe(404);
    expect(readFile).not.toHaveBeenCalled();
  },
);
