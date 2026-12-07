import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import Signup from '@/app/(auth)/signup/page';
import { SignupDraftProvider } from '@/features/auth/model/SignupDraftProvider';
import { inviteOptions } from '../api/invitations';

// Server rendering disables every field until hydration. Report the hydrated
// snapshot so the invitation lock is the only thing that can disable a field.
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>();
  return {
    ...react,
    useSyncExternalStore: (
      _subscribe: unknown,
      _client: unknown,
      server: () => unknown,
    ) => {
      const value = server();
      return value === false ? true : value;
    },
  };
});
vi.mock('next/navigation', () => ({
  usePathname: () => '/signup',
  useSearchParams: () => new URLSearchParams('adminInvite=tok'),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/features/auth/api/session', () => ({
  useSession: () => ({ account: undefined, refresh: vi.fn() }),
}));

it('화면이 준비된 초대 가입에서도 이메일만 잠긴다', () => {
  const client = new QueryClient();
  client.setQueryData(inviteOptions('tok').queryKey, {
    companyId: 'c',
    company: '라온 팀',
    email: 'new@example.test',
    existingAccount: false,
    state: 'pending',
  });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <SignupDraftProvider>
        <Signup />
      </SignupDraftProvider>
    </QueryClientProvider>,
  );
  const input = (id: string) =>
    html.match(/<input\b[^>]*>/g)!.find((tag) => tag.includes(`id="${id}"`))!;
  expect(input('email')).toContain('disabled=""');
  for (const id of ['name', 'password', 'confirm'])
    expect(input(id)).not.toContain('disabled=""');
});
