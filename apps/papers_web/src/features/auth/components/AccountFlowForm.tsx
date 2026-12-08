'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { Motion } from '@/components/common/Motion';

import Link from 'next/link';
import { Clock3, Check } from 'lucide-react';
import { Layout, Right, Panel } from '@/components/common/AuthLayout';
import { AuthBrand } from '@/features/auth/components/AuthControls';
import { TextLink } from '@/components/common/TextLink';
import { Button, Input } from '@/components/ui';
import { FormField } from '@/components/common/FormField';
import { InvitationCard } from '@/features/auth/components/AccountFlowSupport';
import type { AccountFlowState } from '../hooks/useAccountFlowState';
export function AccountFlowForm(model: AccountFlowState) {
  const {
    token,
    ready,
    preview,
    signedIn,
    serverError,
    invite,
    reset,
    expired,
    done,
    busy,
    values,
    errors,
    agreed,
    setAgreed,
    title,
    fieldProps,
    submit,
  } = model;
  return (
    <Layout>
      <Panel>
        <h2>
          {invite ? '초대장이' : reset ? '새 비밀번호로' : '비밀번호는'}
          <br />
          {invite
            ? expired
              ? '만료됐어요'
              : '도착했어요'
            : reset
              ? '다시 시작해요'
              : '다시 정하면 돼요'}
        </h2>
        <p>
          {invite
            ? expired
              ? '초대 링크는 보낸 날부터 7일 동안만 쓸 수 있어요.'
              : '계정을 만들면 바로 스페이스에 참여해요.'
            : reset
              ? '재설정 링크는 보낸 시각부터 30분 동안 유효해요.'
              : '가입한 이메일로 재설정 링크를 보내드려요.'}
        </p>
      </Panel>
      <Right>
        <div
          className={authClassNames(
            'accountFlow' + (invite ? ' authInvite' : ''),
          )}
        >
          <AuthBrand />
          {expired && (
            <Clock3
              className={authClassNames('expired-icon')}
              size={24}
              aria-hidden
            />
          )}
          <h1>{title}</h1>
          {expired ? (
            <>
              <p className={authClassNames('authDescription')}>
                {invite
                  ? '이 링크로는 더 이상 참여할 수 없어요. 스페이스 관리자에게 초대를 다시 보내 달라고 요청해 주세요.'
                  : '새 비밀번호 재설정 링크를 요청해 주세요.'}
              </p>
              {invite && preview && <InvitationCard />}
              <div className={authClassNames('authExpiredActions')}>
                <Button asChild>
                  <Link href={invite ? '/contact' : '/forgot-password'}>
                    {invite ? '관리자에게 재초대 요청하기' : '재설정 링크 요청'}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/login">로그인</Link>
                </Button>
              </div>
              {invite && (
                <p className={authClassNames('authFootnote')}>
                  재초대가 필요하면 관리자에게 문의해 주세요.
                </p>
              )}
            </>
          ) : done ? (
            <>
              <p className={authClassNames('notice')} role="status">
                등록된 이메일이라면 재설정 안내를 받을 수 있어요.
              </p>
            </>
          ) : (
            <>
              <p className={authClassNames('authDescription')}>
                {invite
                  ? signedIn
                    ? '초대 정보를 확인하고 스페이스에 참여해 주세요.'
                    : '아래 정보로 계정을 만들고 참여하세요.'
                  : reset
                    ? '이전에 쓰던 비밀번호와 다른 비밀번호를 입력해 주세요.'
                    : '가입할 때 쓴 이메일을 입력하면 비밀번호를 다시 정할 수 있는 링크를 보내요.'}
              </p>
              {invite && preview && <InvitationCard />}
              {serverError && (
                <p role="alert" className={authClassNames('notice')}>
                  {serverError}
                </p>
              )}
              {!preview && !invite && (
                <p className={authClassNames('notice')}>
                  이메일 재설정 기능은 준비 중이에요.
                </p>
              )}
              <form method="post" noValidate onSubmit={submit}>
                {!reset && !(invite && signedIn) && (
                  <FormField
                    id="email"
                    label={invite ? '초대받은 이메일' : '이메일'}
                    error={errors.email}
                  >
                    <Input
                      {...fieldProps('email')}
                      required
                      readOnly={invite && preview}
                      type="email"
                      autoComplete="email"
                      placeholder="name@company.com"
                    />
                  </FormField>
                )}
                {invite && !signedIn && (
                  <FormField id="name" label="이름" error={errors.name}>
                    <Input
                      {...fieldProps('name')}
                      required
                      autoComplete="name"
                      placeholder="이름을 입력하세요"
                    />
                  </FormField>
                )}
                {(reset || (invite && !signedIn)) && (
                  <FormField
                    id="password"
                    label={reset ? '새 비밀번호' : '비밀번호'}
                    error={errors.password}
                  >
                    <Input
                      {...fieldProps('password')}
                      placeholder={preview ? '8자 이상' : '12자 이상'}
                      type="password"
                      required
                      autoComplete="new-password"
                    />
                  </FormField>
                )}
                {reset && (
                  <>
                    <FormField
                      id="confirm"
                      label="새 비밀번호 확인"
                      error={errors.confirm}
                    >
                      <Input
                        {...fieldProps('confirm')}
                        placeholder="한 번 더 입력"
                        type="password"
                        required
                        autoComplete="new-password"
                      />
                    </FormField>
                    <ul
                      className={authClassNames('passwordRules')}
                      aria-label="비밀번호 규칙"
                    >
                      {[
                        ['8자 이상', values.password.length >= 8],
                        [
                          '영문과 숫자를 함께 사용',
                          /[A-Za-z]/.test(values.password) &&
                            /[0-9]/.test(values.password),
                        ],
                        [
                          '두 비밀번호가 같아요',
                          !!values.password &&
                            values.password === values.confirm,
                        ],
                      ].map(([label, met]) => (
                        <li key={String(label)} data-met={met}>
                          <span>
                            <Check size={12} aria-hidden />
                          </span>
                          {label}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {invite && !signedIn && (
                  <label className={authClassNames('authAgreement')}>
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                    />
                    <span>
                      <TextLink
                        href="/terms"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        이용약관
                      </TextLink>
                      과{' '}
                      <TextLink
                        href="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        개인정보 처리방침
                      </TextLink>
                      에 동의해요.
                    </span>
                  </label>
                )}
                <Button
                  type="submit"
                  disabled={
                    !ready ||
                    busy ||
                    (!preview && !invite) ||
                    (invite && !signedIn && !agreed)
                  }
                  aria-busy={busy}
                >
                  {busy && (
                    <Motion preset="spin">
                      <span
                        className={authClassNames('loginSpinner')}
                        aria-hidden
                      />
                    </Motion>
                  )}
                  {invite
                    ? '참여하기'
                    : reset
                      ? '비밀번호 변경'
                      : '재설정 링크 보내기'}
                </Button>
              </form>
            </>
          )}
          {!expired && (
            <footer>
              {invite ? (
                <>
                  이미 계정이 있나요?{' '}
                  <TextLink
                    href={'/login?invite=' + encodeURIComponent(token || '')}
                  >
                    로그인하고 참여하기
                  </TextLink>
                </>
              ) : (
                <TextLink href="/login">로그인으로 돌아가기</TextLink>
              )}
            </footer>
          )}
        </div>
      </Right>
    </Layout>
  );
}
