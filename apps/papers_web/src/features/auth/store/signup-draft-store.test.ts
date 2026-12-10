import { expect, it } from 'vitest';
import { useSignupDraftStore } from './signup-draft-store';

it('가입 초안을 메모리에 두고 비울 수 있다', () => {
  const { setDraft } = useSignupDraftStore.getState();
  setDraft({
    name: 'a',
    email: 'a@example.com',
    password: 'x',
    emailVerificationId: 'v',
  });
  expect(useSignupDraftStore.getState().draft?.email).toBe('a@example.com');
  setDraft(null);
  expect(useSignupDraftStore.getState().draft).toBeNull();
});
