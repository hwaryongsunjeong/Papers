import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { useLearningScope } from './useLearningDashboard';

const state = vi.hoisted(() => ({
  identity: { role: 'STAFF', department: 'service' } as PreviewIdentity,
  product: null as unknown,
  query: '',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/learning',
  useSearchParams: () => new URLSearchParams(state.query),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/providers/ProductProvider', () => ({
  useProduct: () => state.product,
}));
vi.mock('@/features/department/hooks/usePreviewIdentity', () => ({
  usePreviewIdentity: () => ({ identity: state.identity, ready: true }),
}));

function scopeOf() {
  let result: ReturnType<typeof useLearningScope> | undefined;
  function Probe() {
    result = useLearningScope();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return result!;
}

beforeEach(() => {
  state.identity = { role: 'STAFF', department: 'service' };
  state.product = null;
  state.query = '';
});

describe('학습 로그 사용 범위(프리뷰)', () => {
  it.each([
    [{ role: 'STAFF', department: 'service' }, true],
    [{ role: 'LEAD', department: 'service' }, true],
    [{ role: 'STAFF', department: 'lab' }, false],
    [{ role: 'LEAD', department: 'lab' }, false],
    [{ role: 'ADMIN', department: null }, false],
    [{ role: 'ADMIN', department: 'service' }, false],
  ] as [PreviewIdentity, boolean][])('%o → 허용 %s', (identity, allowed) => {
    state.identity = identity;
    expect(scopeOf().allowed).toBe(allowed);
  });

  it('신원마다 다른 범위 값을 쓴다', () => {
    const staff = scopeOf().scope;
    state.identity = { role: 'LEAD', department: 'service' };
    expect(scopeOf().scope).not.toEqual(staff);
  });

  it('프리뷰 상태는 정해진 값만 받고 나머지는 기본 상태로 둔다', () => {
    state.query = 'preview=empty';
    expect(scopeOf().scope).toMatchObject({ mode: 'preview', state: 'empty' });
    state.query = 'preview=hack';
    expect(scopeOf().scope).toMatchObject({ mode: 'preview', state: 'ready' });
  });
});

describe('학습 로그 사용 범위(서버)', () => {
  it('로그인 사용자 기준으로 묻고, 계약 전에는 요청하지 않는다', () => {
    state.product = { account: { user: { id: 'u-1' } } };
    state.query = 'preview=empty';
    const result = scopeOf();
    expect(result.scope).toEqual({ mode: 'server', userId: 'u-1' });
    expect(result.available).toBe(false);
  });
});
