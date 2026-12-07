import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import Signup from '@/app/(auth)/signup/page';
import { SignupDraftProvider } from '@/features/auth/model/SignupDraftProvider';
import { inviteOptions, pendingInvitationsKey } from '../api/invitations';
import { AdminInviteAccept } from './AdminInviteAccept';
import { InvitationInbox } from './InvitationInbox';
import { InvitationLetter } from './InvitationLetter';

const state = vi.hoisted(() => ({
  search: '',
  account: undefined as unknown,
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ token: 'tok' }),
  usePathname: () => '/admin-invite/tok',
  useSearchParams: () => new URLSearchParams(state.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/features/auth/api/session', () => ({
  useSession: () => ({ account: state.account, refresh: vi.fn() }),
}));

const invite = {
  companyId: 'c',
  company: '라온 팀',
  email: 'new@example.test',
  existingAccount: false,
  state: 'pending',
};
function render(node: ReactNode, seed?: (client: QueryClient) => void) {
  const client = new QueryClient();
  seed?.(client);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <SignupDraftProvider>{node}</SignupDraftProvider>
    </QueryClientProvider>,
  );
}
const withInvite =
  (patch: Partial<typeof invite> = {}) =>
  (client: QueryClient) =>
    client.setQueryData(inviteOptions('tok').queryKey, { ...invite, ...patch });

beforeEach(() => {
  state.search = '';
  state.account = { user: null, csrfToken: 'csrf' };
});

it('계정이 없는 초대 링크는 일반 회원가입으로 연결한다', () => {
  const html = render(<AdminInviteAccept />, withInvite());
  expect(html).toContain('href="/signup?adminInvite=tok"');
  expect(html).not.toContain('type="password"');
});

it('계정이 있는 초대 링크는 안내 후 로그인으로 연결한다', () => {
  const html = render(
    <AdminInviteAccept />,
    withInvite({ existingAccount: true }),
  );
  expect(html).toContain('이미 계정이 있어요');
  expect(html).toContain('href="/login?adminInvite=tok"');
  expect(html).not.toContain('href="/signup');
});

it('초대 가입은 이메일을 비활성화하고 인증완료로 표시하며 이름은 비워 둔다', () => {
  state.search = 'adminInvite=tok';
  const html = render(<Signup />, withInvite());
  const input = (id: string) =>
    html.match(/<input\b[^>]*>/g)!.find((tag) => tag.includes(`id="${id}"`))!;
  expect(input('email')).toContain('value="new@example.test"');
  expect(input('email')).toContain('disabled=""');
  expect(input('name')).toContain('value=""');
  expect(html).toContain('인증완료');
  expect(html).not.toContain('인증하기');
});

it('대기 중인 초대는 홈에 알림으로 남는다', () => {
  const seed = (invitations: unknown[]) => (client: QueryClient) =>
    client.setQueryData(pendingInvitationsKey('u'), { invitations });
  const html = render(
    <InvitationInbox userId="u" csrf="csrf" />,
    seed([{ id: 'i', companyId: 'c', company: '라온 팀', expiresAt: '' }]),
  );
  expect(html).toContain('초대장이 도착했어요');
  expect(html).toContain('라온 팀');
  expect(html).toContain('편지 열기');
  expect(render(<InvitationInbox userId="u" csrf="csrf" />, seed([]))).toBe('');
});

it('편지에는 초대 수락 버튼이 있고 수락 후에는 합류 도장을 보여준다', () => {
  const props = {
    company: '라온 팀',
    busy: false,
    error: '',
    onAccept: vi.fn(),
    onLater: vi.fn(),
    onVisit: vi.fn(),
  };
  const before = render(<InvitationLetter {...props} accepted={false} />);
  expect(before).toContain('초대 수락');
  expect(before).not.toContain('합류 완료');
  const after = render(<InvitationLetter {...props} accepted />);
  expect(after).toContain('합류 완료');
  expect(after).toContain('회사 둘러보기');
  expect(after).not.toContain('초대 수락</button>');
});
