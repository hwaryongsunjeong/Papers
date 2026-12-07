import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { pages, references } from './catalog';

it('현황판의 시안 링크는 등록된 화면의 실제 이미지로 연결된다', () => {
  const urls = new Set<string>(pages.map(([, , url]) => url));
  for (const [url, reference] of Object.entries(references)) {
    expect(urls.has(url)).toBe(true);
    const asset = new URL(
      '../../../../public/design-reference/' +
        reference +
        (reference.endsWith('.png') ? '' : '.webp'),
      import.meta.url,
    );
    expect(existsSync(asset), reference).toBe(true);
  }
});

it('팀장이 이후 요청한 공개 페이지를 현황판에 포함한다', () => {
  const urls = pages.map(([, , url]) => url);
  for (const url of ['/welcome', '/about', '/guide', '/pricing'])
    expect(urls).toContain(url);
  expect(
    Object.values(references).some((name) => name.startsWith('90-marketing-')),
  ).toBe(false);
});
