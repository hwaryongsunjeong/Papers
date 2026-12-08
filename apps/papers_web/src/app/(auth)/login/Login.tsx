'use client';
import { authClassNames } from "@/features/auth/components/authStyles";

import { Motion } from '@/components/common/Motion';

import { api, type Account } from '@/lib/api/client';
import { useSession } from '@/features/auth/api/session';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import {
  AuthBrand,
  AuthToast,
  PasswordInput,
  emailError,
} from '@/features/auth/components/AuthControls';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FormField } from '@/components/common/FormField';
import { Button, Input } from '@/components/ui';
import { Checkbox } from '@/components/common/Checkbox';
import { TextLink } from '@/components/common/TextLink';

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function Login({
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
  const session = useSession(false);
  const [serverError, setServerError] = useState('');
  const [errors, setErrors] = useState({
    email: preview === 'invalid' ? '이메일 주소를 확인해 주세요.' : '',
    password: '',
  });
  const [busy, setBusy] = useState(preview === 'loading');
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
    setErrors(next);
    setFailed(false);
    if (next.email || next.password) {
      (next.email ? email : password).focus();
      return;
    }
    setBusy(true);
    setServerError('');
    try {
      if (preview) {
        if (preview === 'server' || preview === 'invalid') setFailed(true);
        return;
      }
      const current = await api<Account>('identity', '/auth/me');
      await api('identity', '/auth/login', {
        method: 'POST',
        csrf: current.csrfToken,
        body: { email: email.value.trim(), password: password.value },
      });
      await session.refresh();
      password.value = '';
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
    } finally {
      setBusy(false);
    }
  }
  return (
    <Layout>
      <Panel>
        <h2>
          <span>
            게임사 보고서,
            <br />
            오목이와 함께 써요
          </span>
        </h2>
        <p>
          <span>
            작성부터 검토, 매주 금요일 유저 반응 보고까지 한 곳에서 이어져요.
          </span>
        </p>
      </Panel>
      <Right>
        <form
          className={authClassNames("pb-login-login-form")}
          method="post"
          noValidate
          onSubmit={submit}
        >
          <header>
            <AuthBrand />
            <h1>다시 만나서 반가워요</h1>
            <p>회사 이메일로 로그인해 주세요.</p>
          </header>
          {serverError && (
            <p className={authClassNames("pb-login-login-errortext")} role="alert">
              {serverError}
            </p>
          )}
          {failed && (
            <p className={authClassNames("pb-login-login-errortext")} role="alert">
              이메일 또는 비밀번호가 맞지 않아요
            </p>
          )}
          {(['email', 'password'] as const).map((id) => {
            const Control = id === 'password' ? PasswordInput : Input;
            return (
              <FormField
                key={id}
                id={id}
                label={id === 'email' ? '이메일' : '비밀번호'}
                error={errors[id]}
              >
                <Control
                  id={id}
                  name={id}
                  type={id}
                  disabled={!ready || busy}
                  required
                  autoComplete={
                    id === 'email' ? 'username' : 'current-password'
                  }
                  placeholder={
                    id === 'email'
                      ? 'name@company.com'
                      : '비밀번호를 입력하세요'
                  }
                  aria-invalid={!!errors[id]}
                  aria-describedby={errors[id] ? id + '-message' : undefined}
                  onBlur={(e) =>
                    setErrors((old) => ({
                      ...old,
                      [id]:
                        id === 'email'
                          ? emailError(e.target.value)
                          : e.target.value
                            ? ''
                            : '비밀번호를 입력해 주세요.',
                    }))
                  }
                  onChange={() => {
                    setErrors((old) => ({ ...old, [id]: '' }));
                    setFailed(false);
                  }}
                />
              </FormField>
            );
          })}
          <div className={authClassNames("pb-login-login-options")}>
            <Checkbox label="로그인 상태 유지" defaultChecked />
            <TextLink href="/forgot-password">비밀번호를 잊으셨나요?</TextLink>
          </div>
          <Button type="submit" disabled={!ready || busy} aria-busy={busy}>
            {busy ? (
              <>
                <Motion preset="spin"><span className={authClassNames("pb-login-login-spinner")} /></Motion> 로그인 중
              </>
            ) : (
              '로그인'
            )}
          </Button>
          <footer>
            아직 계정이 없나요? <TextLink href="/signup">회원가입</TextLink>
          </footer>
        </form>
        {resetPreview && (
          <AuthToast message="이메일과 비밀번호를 입력해 로그인해 주세요." />
        )}
      </Right>
    </Layout>
  );
}
