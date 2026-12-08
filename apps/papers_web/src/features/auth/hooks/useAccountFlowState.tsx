'use client';
import {
  requiredNameField,
  accountPasswordField,
  confirmationField,
  fieldMessage,
} from '../schemas/fields';
import { useMutation } from '@tanstack/react-query';
import { readSession } from '@/features/auth/api/session';
import { acceptInvitation } from '@/features/auth/api/auth';

import { writeRawMany } from '@/store/preview-store';
import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from '@/features/auth/api/session';

import {
  emailError,
  passwordError,
} from '@/features/auth/components/AuthControls';

import {
  subscribe,
  previewSession,
  Field,
} from '@/features/auth/components/AccountFlowSupport';
export function useAccountFlowState({
  kind,
  token,
}: {
  kind: 'forgot' | 'reset' | 'invite';
  token?: string;
}) {
  const mutation = useMutation({
    mutationFn: (work: () => Promise<void>) => work(),
    retry: false,
    gcTime: 0,
  });
  const busy = mutation.isPending;
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const preview = useSearchParams().get('preview') === '1';
  const session = useSession(!preview);
  const previewSignedIn = useSyncExternalStore(
    subscribe,
    previewSession,
    () => false,
  );
  const signedIn = preview ? previewSignedIn : !!session.account?.user;
  const [serverError, setServerError] = useState('');
  const invite = kind === 'invite',
    reset = kind === 'reset';
  const expired = kind !== 'forgot' && (!token || token === 'expired');
  const [done, setDone] = useState(false);
  const [values, setValues] = useState({
    email: invite && preview ? 'jiho@raongames.io' : '',
    name: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Record<Field, string>>({
    email: '',
    name: '',
    password: '',
    confirm: '',
  });
  const [agreed, setAgreed] = useState(true);
  const router = useRouter();
  const title = invite
    ? expired
      ? '초대 링크가 만료됐어요'
      : '스페이스에 초대받았어요'
    : reset
      ? expired
        ? '재설정 링크가 만료됐어요'
        : '새 비밀번호 정하기'
      : done
        ? '재설정 안내를 확인해 주세요'
        : '비밀번호를 잊으셨나요?';

  function validate(field: Field) {
    if (field === 'email') return emailError(values.email);
    if (field === 'name') return fieldMessage(requiredNameField, values.name);
    if (field === 'password')
      return preview
        ? passwordError(values.password)
        : fieldMessage(accountPasswordField, values.password);
    return fieldMessage(
      confirmationField(values.password, '비밀번호가 일치하지 않아요.'),
      values.confirm,
    );
  }
  function fieldProps(field: Field) {
    return {
      id: field,
      name: field,
      value: values[field],
      disabled: !ready || busy,
      'aria-invalid': !!errors[field],
      'aria-describedby': errors[field] ? field + '-message' : undefined,
      onBlur: () => setErrors((old) => ({ ...old, [field]: validate(field) })),
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        setValues((old) => ({ ...old, [field]: event.target.value }));
        setErrors((old) => ({ ...old, [field]: '' }));
      },
    };
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready) return;
    const fields: Field[] = invite
      ? signedIn
        ? []
        : ['email', 'name', 'password']
      : reset
        ? ['password', 'confirm']
        : ['email'];
    const next = { email: '', name: '', password: '', confirm: '' };
    for (const field of fields) next[field] = validate(field);
    setErrors(next);
    const invalid = fields.find((field) => next[field]);
    if (invalid) {
      (
        event.currentTarget.elements.namedItem(invalid) as HTMLInputElement
      )?.focus();
      return;
    }
    if (invite && !signedIn && !agreed) return;

    await mutation
      .mutateAsync(async () => {
        if (!preview) {
          setServerError('');
          try {
            if (!invite)
              throw new Error(
                '이메일을 통한 비밀번호 재설정은 아직 준비 중이에요. 로그인한 계정의 보안 설정에서는 비밀번호를 변경할 수 있어요.',
              );
            const current = await readSession();
            await acceptInvitation(
              token ?? '',
              current.user
                ? { email: current.user.email }
                : {
                    email: values.email,
                    name: values.name,
                    password: values.password,
                  },
              current.csrfToken,
            );
            setValues((old) => ({ ...old, password: '', confirm: '' }));
            await session.refresh();
            router.push('/');
          } catch (e) {
            setServerError(
              e instanceof Error ? e.message : '참여하지 못했어요.',
            );
          } finally {
          }
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 300));

        if (invite) {
          // Only preview navigation depends on this form; a failed write is ignored.
          writeRawMany([
            ['pb-auth-preview-signed-in', 'true'],
            ['pb-auth-preview-invite', token || ''],
          ]);
          setValues((old) => ({ ...old, password: '', confirm: '' }));
          router.push('/');
        } else if (reset) {
          setValues((old) => ({ ...old, password: '', confirm: '' }));
          router.push('/login?reset=preview');
        } else setDone(true);
      })
      .finally(() => mutation.reset());
  }

  return {
    kind,
    token,
    ready,
    preview,
    session,
    previewSignedIn,
    signedIn,
    serverError,
    setServerError,
    invite,
    reset,
    expired,
    done,
    setDone,
    busy,
    values,
    setValues,
    errors,
    setErrors,
    agreed,
    setAgreed,
    router,
    title,
    validate,
    fieldProps,
    submit,
  };
}
export type AccountFlowState = ReturnType<typeof useAccountFlowState>;
