import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ProductProvider } from '@/providers/ProductProvider';
import { Dashboard } from '@/features/home/components/Dashboard';
import type { Account } from '@/lib/api/client';

const state = vi.hoisted(() => ({
  path: '/',
  account: undefined as unknown,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => state.path,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/features/auth/api/session', () => ({
  useSession: () => ({
    account: state.account,
    error: null,
    isError: false,
    refetch: vi.fn(),
    refresh: vi.fn(),
  }),
}));
vi.mock('@/features/workspace/hooks/useProductResources', () => ({
  useProductResources: () => ({
    loading: false,
    error: null,
    missingSpace: false,
    preferenceKey: [],
    data: {
      profile: { id: 'u', name: '가입자', avatar: '' },
      preferences: {
        version: 1,
        pinnedSpaces: [],
        favorites: [],
        recent: [],
        compact: null,
      },
      companyMembers: [],
      members: [],
      events: [],
      notifications: [],
      spaces: [],
      space: undefined,
      templates: [],
      blocks: [],
    },
  }),
}));

const anonymous: Account = { user: null, csrfToken: 'csrf' };
const signedIn = (companies: Account['companies']): Account => ({
  user: { id: 'u', name: '가입자', email: 'user@example.test' },
  csrfToken: 'csrf',
  companies,
  spaces: [],
});
const render = (children = <p>앱 화면</p>) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <ProductProvider>{children}</ProductProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  state.path = '/';
  state.account = anonymous;
  // 기존 테스트는 서버 연동 모드를 검사한다. 화면 단계 기본값은 아래 별도 테스트에서 확인한다.
  vi.stubEnv('NEXT_PUBLIC_API_MODE', 'server');
});
afterEach(() => vi.unstubAllEnvs());

it('화면 단계 기본값에서는 세션 없이도 화면을 그대로 보여준다', () => {
  vi.unstubAllEnvs();
  state.account = undefined;
  const html = render();
  expect(html).toContain('앱 화면');
  expect(html).not.toContain('서비스에 연결할 수 없습니다');
});

it('로그아웃 상태의 / 는 랜딩을 보여주고 로그인으로 연결한다', () => {
  const html = render();
  expect(html).toContain('welcomeHero');
  expect(html).toContain('href="/login"');
  expect(html).not.toContain('앱 화면');
});

it('랜딩의 로고는 홈(/)으로 연결한다', () => {
  const brands = render().match(/<a\b[^>]*marketingBrand[^>]*>/g) ?? [];
  expect(brands.length).toBeGreaterThan(0);
  for (const brand of brands) expect(brand).toContain('href="/"');
});

it('세션을 확인하는 동안에는 랜딩을 먼저 보여주지 않는다', () => {
  state.account = undefined;
  const html = render();
  expect(html).toContain('aria-busy="true"');
  expect(html).not.toContain('불러오고 있어요');
  expect(html).not.toContain('welcomeHero');
});

it('로그아웃 상태의 다른 앱 화면은 로그인 안내를 유지한다', () => {
  state.path = '/calendar';
  const html = render();
  expect(html).toContain('로그인하고 팀의 문서를 확인해 주세요.');
  expect(html).not.toContain('welcomeHero');
});

it('로그인하면 / 에 앱 화면을 보여준다', () => {
  state.account = signedIn([]);
  const html = render();
  expect(html).toContain('앱 화면');
  expect(html).not.toContain('welcomeHero');
});

it.each([
  ['회사 없음', []],
  ['관리자 계정', [{ id: 'c', name: '회사', role: 'admin' as const }]],
])(
  '%s의 홈도 신원 복원 전에는 홈 구조의 스켈레톤을 보여준다',
  (_, companies) => {
    state.account = signedIn(companies);
    const html = render(<Dashboard />);
    expect(html).toContain('data-page-skeleton="home"');
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('회사의 작업 공간을 관리해요');
    expect(html).not.toContain('아직 소속된 회사가 없어요');
    expect(html).not.toContain('href="/onboarding/company"');
  },
);
