import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Login } from './Login';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/login',
}));
const render = () =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <Login />
    </QueryClientProvider>,
  );
it('서버 HTML에서 자격 증명 입력과 제출을 비활성화하고 POST를 지정한다', () => {
  const html = render();
  expect(html.match(/<form\b[^>]*>/)?.[0]).toContain('method="post"');
  for (const name of ['loginId', 'password']) {
    const input = html
      .match(/<input\b[^>]+>/g)
      ?.find((tag) => tag.includes('name="' + name + '"'));
    expect(input).toContain('disabled=""');
  }
  expect(html.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0]).toContain(
    'disabled=""',
  );
});
it('이메일 대신 아이디를 받고 가입·비밀번호 찾기 링크가 없다 (기획서 v7 5장)', () => {
  const html = render();
  expect(html).toContain('아이디');
  expect(html).not.toContain('name="email"');
  expect(html).not.toContain('href="/signup"');
  expect(html).not.toContain('href="/forgot-password"');
  expect(html).toContain('비밀번호를 잊으셨나요? 운영팀에게 문의하세요.');
});
