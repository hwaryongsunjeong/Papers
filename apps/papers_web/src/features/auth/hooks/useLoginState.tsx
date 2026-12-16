'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginRequestSchema } from '@papers/schemas';
import { identityV2Enabled, loginV2 } from '../api/identity-v2';
import { setIdentitySession } from '../api/session-v2';
import { readSession } from '@/features/auth/api/session';
import { login } from '@/features/auth/api/auth';

import { useSession } from '@/features/auth/api/session';

import { emailError } from '@/features/auth/components/AuthControls';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import {
  subscribe,
  clientReady,
  serverReady,
} from '@/features/auth/utils/LoginSupport';
export function useLoginState({
  preview,
  invitation,
  adminInvitation,
  resetPreview = false,
}: {
  preview?: 'invalid' | 'loading' | 'server';
  invitation?: string;
  adminInvitation?: string;
  resetPreview?: boolean;
}) {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const router = useRouter();
  const client = useQueryClient();
  const session = useSession(false);
  const [serverError, setServerError] = useState('');
  const [errors, setErrors] = useState({
    email: preview === 'invalid' ? '이메일 주소를 확인해 주세요.' : '',
    password: '',
  });
  const mutation = useMutation({
    mutationFn: async (input: { email: string; password: string }) => {
      if (identityV2Enabled()) {
        const result = await loginV2({
          login_id: input.email,
          password: input.password,
        });
        await setIdentitySession(client, result);
        return result;
      }
      const current = await readSession();
      await login(input, current.csrfToken);
      await session.refresh();
      return null;
    },
    retry: false,
  });
  const busy = preview === 'loading' || mutation.isPending;
  const [failed, setFailed] = useState(preview === 'server');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const email = form.elements.namedItem('email') as HTMLInputElement;
    const password = form.elements.namedItem('password') as HTMLInputElement;
    const next = {
      email: emailError(email.value),
      password: password.value ? '' : '비밀번호를 입력해 주세요.',
    };
    if (identityV2Enabled()) {
      const parsed = loginRequestSchema.safeParse({
        login_id: email.value,
        password: password.value,
      });
      if (!parsed.success)
        for (const issue of parsed.error.issues) {
          if (issue.path[0] === 'login_id')
            next.email = '이메일 형식의 로그인 아이디를 확인해 주세요.';
          if (issue.path[0] === 'password')
            next.password = '비밀번호를 확인해 주세요.';
        }
    }
    setErrors(next);
    setFailed(false);
    if (next.email || next.password) {
      (next.email ? email : password).focus();
      return;
    }
    setServerError('');
    try {
      if (preview) {
        if (preview === 'server' || preview === 'invalid') setFailed(true);
        return;
      }
      const authenticated = await mutation.mutateAsync({
        email: email.value.trim(),
        password: password.value,
      });
      password.value = '';
      if (authenticated) {
        router.replace(
          authenticated.user.must_change_password ? '/change-password' : '/',
        );
        return;
      }
      router.push(
        adminInvitation
          ? '/admin-invite/' + encodeURIComponent(adminInvitation)
          : invitation
            ? '/invite/' + encodeURIComponent(invitation)
            : '/',
      );
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : '로그인하지 못했어요. 다시 시도해 주세요.',
      );
    }
  }

  return {
    preview,
    invitation,
    adminInvitation,
    resetPreview,
    ready,
    router,
    session,
    serverError,
    setServerError,
    errors,
    setErrors,
    busy,
    failed,
    setFailed,
    submit,
  };
}
export type LoginState = ReturnType<typeof useLoginState>;
