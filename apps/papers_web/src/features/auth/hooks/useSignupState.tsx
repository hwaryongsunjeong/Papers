'use client';

import { useSignupDraft } from '@/features/auth/store/signup-draft-store';

import { useSession } from '@/features/auth/api/session';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { inviteOptions } from '@/features/company/api/invitations';

import { emailError, passwordError } from '@/features/auth/components/AuthControls';
import { useSignupPreview } from '@/features/auth/utils/authPreview';

import { useEmailVerification } from '@/features/auth/hooks/useEmailVerification';
import { subscribe } from '@/features/auth/utils/SignupSupport';
export function useSignupState() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const router = useRouter();
  const signup = useSignupDraft();
  const session = useSession(false);
  const saved = useSignupPreview();
  const [edited, setValues] = useState<{
    name?: string;
    email?: string;
    password: string;
    confirm: string;
  }>(
    signup.form ?? {
      password: '',
      confirm: '',
    },
  );
  // An invitation link already proves its address, so that field is fixed.
  const token = useSearchParams().get('adminInvite') ?? '';
  const invitation = useQuery({ ...inviteOptions(token), enabled: !!token });
  const invite = invitation.data;
  const usable = invite?.state === 'pending' && !invite.existingAccount;
  const values = {
    ...saved,
    ...edited,
    ...(token ? { email: invite?.email ?? '' } : {}),
  };
  const verification = useEmailVerification(token ? undefined : values.email);
  const verified = token ? usable : verification.verified;
  const [seen, setSeen] = useState<
    Partial<Record<'name' | 'email' | 'password' | 'confirm', boolean>>
  >({});
  const [editedAgreements, setAgreements] = useState<boolean[] | null>(
    signup.form?.agreements ?? null,
  );
  const agreements = (editedAgreements ?? saved.agreements).slice(0, 2);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');
  const clearForm = signup.setForm;
  useEffect(() => {
    // The returned snapshot has been moved into this form's local state.
    clearForm(null);
  }, [clearForm]);
  const sendCooldown =
    verification.proof?.state !== 'pending' ? verification.cooldown : 0;
  const errors = {
    name: values.name.trim() ? '' : '이름을 입력해 주세요.',
    email: emailError(values.email),
    password:
      values.password.length < 12
        ? '비밀번호는 12자 이상이어야 해요.'
        : passwordError(values.password),
    confirm:
      values.confirm && values.confirm === values.password
        ? ''
        : '비밀번호를 다시 확인해 주세요.',
  };
  
 return { ready, router, signup, session, saved, edited, setValues, token, invitation, invite, usable, values, verification, verified, seen, setSeen, editedAgreements, setAgreements, agreements, busy, setBusy, saveError, setSaveError, clearForm, sendCooldown, errors };
}
export type SignupState = ReturnType<typeof useSignupState>;
