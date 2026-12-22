import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import { GET } from './route';
vi.mock('node:fs/promises', () => ({ readFile: vi.fn() }));
const get = (...path: string[]) =>
  GET(new NextRequest('https://storybook.paperbird.cloud/'), {
    params: Promise.resolve({ path }),
  });
afterEach(() => {
  vi.clearAllMocks();
});
it('기존 스토리 링크의 선택 항목을 보존한다', async () => {
  const r = await GET(
    new NextRequest(
      'https://paperbird.cloud/storybook/index.html?path=/story/demo',
    ),
    { params: Promise.resolve({ path: ['index.html'] }) },
  );
  expect(r.headers.get('location')).toBe(
    'https://storybook.paperbird.cloud/?path=/story/demo',
  );
});
it.each(['index.html', 'iframe.html', 'index.json', 'assets/example.js'])(
  '로그인 없이 %s 를 제공한다',
  async (file) => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('demo'));
    const r = await get(...file.split('/'));
    expect(r.status).toBe(200);
    expect(await r.text()).toBe('demo');
  },
);
it.each(['..', '.env', '../private', 'a/b', 'a\\b'])(
  '경로 밖 파일을 열지 않는다 (%s)',
  async (part) => {
    expect((await get(part, 'demo.js')).status).toBe(404);
    expect(readFile).not.toHaveBeenCalled();
  },
);
