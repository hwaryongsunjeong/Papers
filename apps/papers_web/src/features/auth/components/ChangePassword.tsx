'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { changePasswordRequestSchema } from '@papers/schemas';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui';
import { LoadingState } from '@/components/common/LoadingState';
import {
  ConnectionUnavailable,
  useNetworkOnline,
} from '@/components/common/ConnectionUnavailable';
import { PasswordInput } from './AuthControls';
import { authClassNames } from './authStyles';
import { changePasswordV2, logoutV2, readSessionV2 } from '../api/identity-v2';
import { setIdentitySession, useIdentitySession } from '../api/session-v2';

const fields = [
  ['current_password', '현재 비밀번호'],
  ['new_password', '새 비밀번호'],
  ['confirmation', '새 비밀번호 확인'],
] as const;
export function ChangePassword({
  embedded = false,
}: { embedded?: boolean } = {}) {
  const session = useIdentitySession();
  const online = useNetworkOnline();
  const [reconnecting, setReconnecting] = useState(false);
  const reconnect = async () => {
    setReconnecting(true);
    try {
      await session.refetch({ cancelRefetch: false });
    } finally {
      setReconnecting(false);
    }
  };
  const client = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const summary = useRef<HTMLParagraphElement>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    if (session.data === null && !session.isError) router.replace('/login');
  }, [session.data, session.isError, router]);
  useEffect(() => {
    if (error) summary.current?.focus();
  }, [error]);
  async function refreshAfterChange() {
    const current = await readSessionV2();
    await setIdentitySession(client, current);
    router.replace(
      current.user.must_change_password ? '/change-password' : '/',
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session.data || inFlight.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = changePasswordRequestSchema.safeParse({
      current_password: data.get('current_password'),
      new_password: data.get('new_password'),
    });
    const errors: Record<string, string> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) {
        errors[String(issue.path[0])] =
          issue.path[0] === 'new_password'
            ? '8~128자이며 영문·숫자·특수문자를 모두 포함해 주세요.'
            : '현재 비밀번호를 입력해 주세요.';
      }
    if (data.get('new_password') !== data.get('confirmation'))
      errors.confirmation = '새 비밀번호가 일치하지 않아요.';
    setFieldErrors(errors);
    setError('');
    if (!parsed.success || Object.keys(errors).length) {
      (
        form.elements.namedItem(
          Object.keys(errors)[0],
        ) as HTMLInputElement | null
      )?.focus();
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await changePasswordV2(parsed.data, session.data);
      form.reset();
      setChanged(true);
      await refreshAfterChange();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : '변경하지 못했어요. 다시 확인해 주세요.',
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function leave() {
    if (!session.data || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await logoutV2(session.data);
      await setIdentitySession(client, null);
      router.replace('/login');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : '로그아웃하지 못했어요.',
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  if (!session.data && (session.isError || !online || reconnecting))
    return (
      <ConnectionUnavailable
        onRetry={() => void reconnect()}
        retrying={session.isFetching || reconnecting}
      />
    );
  if (!session.data && !session.isError) return <LoadingState />;
  const form = (
    <form
      className={
        embedded
          ? 'grid gap-4 rounded-xl bg-muted p-6 md:p-8 [&_input]:bg-white [&_input]:border-0'
          : authClassNames('loginForm')
      }
      method="post"
      noValidate
      onSubmit={submit}
    >
      <header className="grid gap-1.5 [&>p]:m-0">
        <h1 className={embedded ? 'm-0 text-base font-semibold' : undefined}>
          비밀번호 변경
        </h1>
        <p>
          {session.data?.user.must_change_password
            ? '계속하려면 임시 비밀번호를 변경해 주세요.'
            : '현재 비밀번호를 확인한 뒤 새 비밀번호를 저장해요.'}
        </p>
      </header>
      {(error || session.isError) && (
        <p
          ref={summary}
          tabIndex={-1}
          role="alert"
          className={authClassNames('loginError')}
        >
          {error || session.error?.message}
        </p>
      )}
      {changed ? (
        <>
          <p role="status">
            비밀번호가 변경되었습니다. 계정 정보를 다시 확인해 주세요.
          </p>
          <Button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await refreshAfterChange();
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : '계정을 확인하지 못했어요.',
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            계속하기
          </Button>
        </>
      ) : (
        <>
          {fields.map(([key, label]) => (
            <FormField
              key={key}
              id={key}
              label={label}
              error={fieldErrors[key]}
            >
              <PasswordInput
                id={key}
                name={key}
                required
                maxLength={128}
                disabled={busy || !session.data || session.isError}
                autoComplete={
                  key === 'current_password'
                    ? 'current-password'
                    : 'new-password'
                }
                aria-invalid={!!fieldErrors[key]}
                aria-describedby={
                  fieldErrors[key]
                    ? key + '-message'
                    : key === 'new_password'
                      ? 'password-help'
                      : undefined
                }
              />
            </FormField>
          ))}
          <p
            id="password-help"
            className="m-0 -mt-2 text-xs leading-relaxed text-muted-foreground"
          >
            8~128자, 영문·숫자·특수문자를 모두 포함해 주세요.
          </p>
          <Button
            type="submit"
            disabled={busy || !session.data || session.isError}
            aria-busy={busy}
          >
            {busy ? '처리 중' : '비밀번호 저장'}
          </Button>
        </>
      )}
      {session.isError && (
        <Button
          type="button"
          variant="outline"
          onClick={() => void session.refetch()}
        >
          다시 연결
        </Button>
      )}
      <Button
        type="button"
        variant="ghost"
        disabled={busy || !session.data}
        onClick={() => void leave()}
      >
        로그아웃
      </Button>
    </form>
  );
  if (embedded) return form;
  return (
    <Layout>
      <Panel>
        <h2>
          내 계정의
          <br />
          비밀번호를 변경해요
        </h2>
        <p>다른 기기에서는 다시 로그인해야 합니다.</p>
      </Panel>
      <Right>{form}</Right>
    </Layout>
  );
}
