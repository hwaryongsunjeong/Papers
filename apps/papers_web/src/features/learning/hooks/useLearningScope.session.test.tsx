// 실제 ProductProvider·usePreviewIdentity 아래에서 로그인 세션 경계를 확인한다(로그인 상태만 mock).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProductProvider } from '@/providers/ProductProvider';
import { useLearningScope } from './useLearningDashboard';

const state = vi.hoisted(() => ({
  session: null as null | {
    user: { id: string; role: string; department_key: string | null };
  },
  query: '',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/departments/service/learning-logs/students',
  useSearchParams: () => new URLSearchParams(state.query),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/features/auth/components/WorkspaceAuth', () => ({
  useAuthenticatedIdentity: () => state.session,
}));

function scopeOf() {
  let result: ReturnType<typeof useLearningScope> | undefined;
  function Probe() {
    result = useLearningScope();
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <ProductProvider>
        <Probe />
      </ProductProvider>
    </QueryClientProvider>,
  );
  return result!;
}

beforeEach(() => {
  state.session = null;
  state.query = '';
});

describe('학습 로그 사용 범위(로그인 세션)', () => {
  it('로그인 세션이 있으면 서버 모드로 묻고, 계약 전에는 요청하지 않는다', () => {
    state.session = {
      user: { id: 'u-1', role: 'STAFF', department_key: 'service' },
    };
    state.query = 'preview=empty';
    const result = scopeOf();
    expect(result.scope).toEqual({ mode: 'server', userId: 'u-1' });
    expect(result.available).toBe(false);
  });

  it.each([
    ['STAFF', 'service', true],
    ['LEAD', 'service', true],
    ['STAFF', 'lab', false],
    ['LEAD', 'lab', false],
    ['ADMIN', null, false],
  ] as const)(
    '로그인 세션 %s·%s → 서버 모드, 허용 %s(대표·LAB팀은 차단 화면)',
    (role, department_key, allowed) => {
      state.session = { user: { id: 'u-1', role, department_key } };
      const result = scopeOf();
      expect(result.scope.mode).toBe('server');
      expect(result.allowed).toBe(allowed);
    },
  );

  it('로그인 세션이 없으면(화면 단계) 프리뷰로 본다', () => {
    expect(scopeOf().scope).toMatchObject({ mode: 'preview' });
  });
});
