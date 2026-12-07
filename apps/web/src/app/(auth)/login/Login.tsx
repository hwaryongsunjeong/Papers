'use client';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import {
  AuthBrand,
  PasswordInput,
} from '@/features/auth/components/AuthControls';
import { loginFailedText, mockLogin } from '@/features/auth/model/mockAccounts';
import { useMustChangePassword } from '@/features/auth/model/useMustChangePassword';
import { useStored } from '@/features/workspace/model/useStored';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const requiredText = {
  loginId: '아이디를 입력해 주세요.',
  password: '비밀번호를 입력해 주세요.',
} as const;

export function Login({
  preview,
}: {
  preview?: 'invalid' | 'loading' | 'server';
}) {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const router = useRouter();
  const [, setIdentity] = useStored<unknown>('preview-identity', null);
  const [, setMustChange] = useMustChangePassword();
  const [errors, setErrors] = useState({
    loginId: preview === 'invalid' ? requiredText.loginId : '',
    password: '',
  });
  const [busy, setBusy] = useState(preview === 'loading');
  const [failed, setFailed] = useState(preview === 'server');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const loginId = form.elements.namedItem('loginId') as HTMLInputElement;
    const password = form.elements.namedItem('password') as HTMLInputElement;
    const next = {
      loginId: loginId.value.trim() ? '' : requiredText.loginId,
      password: password.value ? '' : requiredText.password,
    };
    setErrors(next);
    setFailed(false);
    if (next.loginId || next.password) {
      (next.loginId ? loginId : password).focus();
      return;
    }
    if (preview) {
      setFailed(true);
      return;
    }
    // DEFAULT: 화면 단계라 목 계정으로만 로그인한다 (mockAccounts.ts).
    const result = mockLogin(loginId.value);
    password.value = '';
    if (!result.ok) {
      setFailed(true);
      loginId.focus();
      return;
    }
    setBusy(true);
    setIdentity(result.identity);
    setMustChange(result.mustChangePassword);
    router.push(result.mustChangePassword ? '/change-password' : '/');
  }
  return (
    <Layout>
      <Panel>
        <h2>
          <span>
            쓰고, 검토하고,
            <br />
            확정해서 보내요
          </span>
        </h2>
        <p>
          <span>
            종이 동물 친구들이 운영하는 Papers 우체국이 문서 작업을 도와요.
          </span>
        </p>
      </Panel>
      <Right>
        <form
          className="pb-login-login-form"
          method="post"
          noValidate
          onSubmit={submit}
        >
          <header>
            <AuthBrand />
            <h1>다시 만나서 반가워요</h1>
            <p>발급받은 아이디로 로그인해 주세요.</p>
          </header>
          {failed && (
            <p className="pb-login-login-errortext" role="alert">
              {loginFailedText}
            </p>
          )}
          {(['loginId', 'password'] as const).map((id) => {
            const Control = id === 'password' ? PasswordInput : Input;
            return (
              <FormField
                key={id}
                id={id}
                label={id === 'loginId' ? '아이디' : '비밀번호'}
                error={errors[id]}
              >
                <Control
                  id={id}
                  name={id}
                  type={id === 'password' ? 'password' : 'text'}
                  disabled={!ready || busy}
                  required
                  autoCapitalize="none"
                  spellCheck={false}
                  autoComplete={
                    id === 'loginId' ? 'username' : 'current-password'
                  }
                  placeholder={
                    id === 'loginId'
                      ? '아이디를 입력하세요'
                      : '비밀번호를 입력하세요'
                  }
                  aria-invalid={!!errors[id]}
                  aria-describedby={errors[id] ? id + '-message' : undefined}
                  onBlur={(e) =>
                    setErrors((old) => ({
                      ...old,
                      [id]: e.target.value.trim() ? '' : requiredText[id],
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
          <Button type="submit" disabled={!ready || busy} aria-busy={busy}>
            {busy ? (
              <>
                <span className="pb-login-login-spinner" /> 로그인 중
              </>
            ) : (
              '로그인'
            )}
          </Button>
          <footer>비밀번호를 잊으셨나요? 운영팀에게 문의하세요.</footer>
        </form>
      </Right>
    </Layout>
  );
}
