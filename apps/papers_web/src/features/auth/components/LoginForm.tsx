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
import { Checkbox } from '@/components/common/Checkbox';
import { TextLink } from '@/components/common/TextLink';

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
          className={authClassNames('loginForm')}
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
            <p className={authClassNames('loginError')} role="alert">
              {serverError}
            </p>
          )}
          {failed && (
            <p className={authClassNames('loginError')} role="alert">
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
          <div className={authClassNames('loginOptions')}>
            <Checkbox label="로그인 상태 유지" defaultChecked />
            <TextLink href="/forgot-password">비밀번호를 잊으셨나요?</TextLink>
          </div>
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
