import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Missing } from './Missing';

it('기본은 404 화면이다', () => {
  const html = renderToStaticMarkup(<Missing />);
  expect(html).toContain('not-found.webp');
  expect(html).toContain('찾으시는 페이지가 접혀서 사라졌어요');
});

it('status 500이면 서버 오류 화면을 보여 준다', () => {
  const html = renderToStaticMarkup(<Missing status={500} />);
  expect(html).toContain('server-error.webp');
  expect(html).toContain('잠깐 문제가 생겼어요');
  expect(html).not.toContain('not-found.webp');
});

it('정적 500 화면은 외부 요청 없이 같은 문구와 그림을 보여 준다', () => {
  const html = readFileSync('public/500.html', 'utf8');
  const rendered = renderToStaticMarkup(<Missing status={500} />);
  const text = (markup: string) => markup.replace(/<[^>]+>|\s/g, '');
  expect(text(html.slice(html.indexOf('<body')))).toBe(text(rendered));
  expect(html).toContain(
    `data:image/webp;base64,${readFileSync('public/images/server-error.webp', 'base64')}`,
  );
  expect(html).not.toMatch(/<(script|link)\b/i);
});
