'use client';
import { authClassNames } from '@/features/auth/components/authStyles';
import { Motion } from '@/components/common/Motion';

import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import {
  AuthBrand,
  AuthToast,
  PasswordInput,
  emailError,
} from '@/features/auth/components/AuthControls';

import { FormField } from '@/components/common/FormField';
import { Button, Input } from '@/components/ui';

import type { LoginState } from '../hooks/useLoginState';
export function LoginForm(model: LoginState) {
  const {
    resetPreview,
    ready,
    serverError,
    errors,
    setErrors,
    busy,
    failed,
    setFailed,
    submit,
  } = model;
  return (
    <Layout>
      <Panel>
        <h2>
          <span>
            함께 쓰는 문서,
            <br />
            Papers로 이어져요
          </span>
        </h2>
        <p>
          <span>
            교육의 기록을 모으고, 검토하고, 한 장의 보고서로 전달하세요.
          </span>
        </p>
      </Panel>
      <Right>
        <form
          className={authClassNames('loginForm')}
          method="post"
          noValidate
          onSubmit={submit}
        >
          <header>
            <AuthBrand />
            <h1>다시 만나서 반가워요</h1>
            <p>발급받은 계정으로 로그인해 주세요.</p>
          </header>
          {serverError && (
            <p className={authClassNames('loginError')} role="alert">
              {serverError}
            </p>
          )}
          {failed && (
            <p className={authClassNames('loginError')} role="alert">
              아이디 또는 비밀번호가 맞지 않아요
            </p>
          )}
          {(['email', 'password'] as const).map((id) => {
            const Control = id === 'password' ? PasswordInput : Input;
            return (
              <FormField
                key={id}
                id={id}
                label={
                  id === 'email' ? '로그인 아이디 (회사 이메일)' : '비밀번호'
                }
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
          <Button type="submit" disabled={!ready || busy} aria-busy={busy}>
            {busy ? (
              <>
                <Motion preset="spin">
                  <span className={authClassNames('loginSpinner')} />
                </Motion>{' '}
                로그인 중
              </>
            ) : (
              '로그인'
            )}
          </Button>
          <footer className="text-center text-sm text-muted-foreground">
            비밀번호를 잊으셨나요? 운영팀에게 문의하세요.
            <br />
            <span className="mt-2 block text-xs">
              직원 계정은 대표가 생성합니다.
            </span>
          </footer>
        </form>
        {resetPreview && (
          <AuthToast message="이메일과 비밀번호를 입력해 로그인해 주세요." />
        )}
      </Right>
    </Layout>
  );
}
