import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Login } from '@/features/auth/components/Login';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/login',
}));
it('서버 HTML에서 자격 증명 입력과 제출을 비활성화하고 POST를 지정한다', () => {
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <Login />
    </QueryClientProvider>,
  );
  expect(html.match(/<form\b[^>]*>/)?.[0]).toContain('method="post"');
  for (const name of ['email', 'password']) {
    const input = html
      .match(/<input\b[^>]+>/g)
      ?.find((tag) => tag.includes('name="' + name + '"'));
    expect(input).toContain('disabled=""');
  }
  expect(html.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0]).toContain(
    'disabled=""',
  );
});
