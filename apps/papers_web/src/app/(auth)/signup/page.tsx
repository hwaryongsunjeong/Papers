'use client';
import { companyClassNames } from "@/features/company/components/companyStyles";

import { authClassNames } from "@/features/auth/components/authStyles";

import { Motion } from '@/components/common/Motion';

import { useSignupDraft } from '@/features/auth/store/signup-draft-store';
import { api, type Account } from '@/lib/api/client';
import { useSession } from '@/features/auth/api/session';
import { AccountSteps } from '@/features/auth/components/AccountSteps';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { inviteOptions } from '@/features/company/api/invitations';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import {
  AuthBrand,
  emailError,
  passwordError,
} from '@/features/auth/components/AuthControls';
import {
  rememberSignupPreview,
  clearSignupPreview,
  useSignupPreview,
} from '@/features/auth/utils/authPreview';
import { Input, Button } from '@/components/ui';
import { FormField } from '@/components/common/FormField';
import { TextLink } from '@/components/common/TextLink';
import { Check, LoaderCircle } from 'lucide-react';
import { useEmailVerification } from '@/features/auth/hooks/useEmailVerification';

const fields = [
  ['name', '이름', '이름을 입력하세요', 'text', 'name'],
  ['email', '이메일', 'name@company.com', 'email', 'email'],
  ['password', '비밀번호', '비밀번호를 입력하세요', 'password', 'new-password'],
  [
    'confirm',
    '비밀번호 확인',
    '비밀번호를 한 번 더 입력하세요',
    'password',
    'new-password',
  ],
] as const;
const terms = ['[필수] 서비스 이용약관', '[필수] 개인정보 수집·이용'];
const subscribe = () => () => {};
export default function Signup() {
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
  return (
    <Layout>
      <Panel className={companyClassNames(authClassNames("pb-signup-page-art"))}>
        <h2>
          플랫폼 가입 한 번이면
          <br />
          회사를 만들 수 있어요
        </h2>
        <p>계정과 회사 공간을 만들고 팀과 함께 업무를 시작해 보세요.</p>
      </Panel>
      <Right>
        <form
          className={companyClassNames(authClassNames("pb-signup-page-form"))}
          method="post"
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !ready || !verified || !agreements[0] || !agreements[1])
              return;
            const invalid = fields.find(([id]) => errors[id]);
            setSeen({ name: true, email: true, password: true, confirm: true });
            if (invalid) {
              (
                e.currentTarget.elements.namedItem(
                  invalid[0],
                ) as HTMLInputElement
              )?.focus();
              return;
            }
            setSaveError('');
            try {
              rememberSignupPreview({
                name: values.name.trim(),
                email: values.email.trim(),
                agreements,
              });
            } catch {
              setSaveError(
                '가입 정보를 이어서 표시하지 못했어요. 입력값을 유지했으니 다시 시도해 주세요.',
              );
              return;
            }
            setBusy(true);
            try {
              const current = await api<Account>('identity', '/auth/me');
              await api('identity', '/auth/register', {
                method: 'POST',
                csrf: current.csrfToken,
                body: {
                  name: values.name.trim(),
                  email: values.email.trim(),
                  password: values.password,
                  ...(token
                    ? { adminInvitationToken: token }
                    : {
                        emailVerificationId: verification.proof!.challengeId!,
                      }),
                  agreements: { terms: '2026-12-03', privacy: '2026-12-03' },
                },
              });
              signup.setDraft(null);
              signup.setForm(null);
              clearSignupPreview();
              setValues((v) => ({ ...v, password: '', confirm: '' }));
              await session.refresh().catch(() => undefined);
              router.push('/onboarding/company');
            } catch (error) {
              const restored = await api<Account>('identity', '/auth/me').catch(
                () => null,
              );
              if (restored?.user?.email === values.email.trim().toLowerCase()) {
                signup.setDraft(null);
                signup.setForm(null);
                clearSignupPreview();
                await session.refresh().catch(() => undefined);
                router.push('/onboarding/company');
              } else
                setSaveError(
                  error instanceof Error
                    ? error.message + ' 가입이 완료됐다면 로그인해 주세요.'
                    : '가입하지 못했어요.',
                );
            } finally {
              setBusy(false);
            }
          }}
        >
          <header>
            <AuthBrand />
            <AccountSteps current={1} />
            <h1>회원가입</h1>
            {token && invite && (
              <p className={companyClassNames(authClassNames("pb-signup-invite-note"))}>
                <b>{invite.company}</b> 초대로 가입해요. 가입 후 홈에서 초대를
                수락할 수 있어요.
              </p>
            )}
            {token &&
              (invitation.error || (invite && !usable) ? (
                <p className={companyClassNames(authClassNames("authFormError"))} role="alert">
                  {invite?.existingAccount ? (
                    <>
                      이미 계정이 있어요.{' '}
                      <TextLink
                        href={'/login?adminInvite=' + encodeURIComponent(token)}
                      >
                        로그인하기
                      </TextLink>
                    </>
                  ) : (
                    <>
                      사용할 수 없는 초대 링크예요.{' '}
                      <TextLink href="/signup">초대 없이 가입하기</TextLink>
                    </>
                  )}
                </p>
              ) : null)}
          </header>
          {fields.map(([id, label, placeholder, type, autoComplete]) => {
            const fixed = id === 'email' && !!token;
            const error =
              id === 'email' && !token && verification.error
                ? verification.duplicate
                  ? '이미 가입한 이메일이에요.'
                  : verification.error
                : seen[id]
                  ? errors[id]
                  : undefined;
            return (
              <FormField
                key={id}
                id={id}
                label={label}
                required
                error={error}
                help={
                  id === 'password'
                    ? '12자 이상, 영문과 숫자를 함께 써 주세요'
                    : undefined
                }
              >
                <div
                  className={companyClassNames(authClassNames(id === 'email' ? 'pb-signup-email-row' : undefined))}
                >
                  <Input
                    id={id}
                    name={id}
                    value={values[id]}
                    type={type}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    required
                    disabled={fixed || !ready || verification.busy || busy}
                    aria-invalid={!!error}
                    aria-describedby={
                      error || id === 'password' ? id + '-message' : undefined
                    }
                    onBlur={() => setSeen((v) => ({ ...v, [id]: true }))}
                    onChange={(e) => {
                      if (id === 'email') verification.reset();
                      setValues({ ...edited, [id]: e.target.value });
                      setSeen((v) => ({ ...v, [id]: false }));
                      setSaveError('');
                    }}
                  />
                  {id === 'email' && (
                    <button
                      type="button"
                      className={companyClassNames(authClassNames("pb-signup-verify-button"))}
                      data-verified={verified}
                      disabled={
                        !!token ||
                        !ready ||
                        !!errors.email ||
                        verification.busy ||
                        verification.verified ||
                        verification.duplicate ||
                        sendCooldown > 0
                      }
                      aria-busy={verification.busy}
                      onClick={async () => {
                        if (
                          verification.busy ||
                          errors.email ||
                          verification.duplicate ||
                          sendCooldown > 0
                        )
                          return;
                        try {
                          rememberSignupPreview({
                            name: values.name,
                            email: values.email,
                            agreements,
                          });
                        } catch {
                          // All fields can still survive navigation in React memory.
                        }
                        const result = await verification.action('begin');
                        if (result?.state === 'pending') {
                          signup.setForm({ ...values, agreements });
                          router.push('/verify-email');
                        }
                      }}
                    >
                      {verification.busy ? (
                        <LoaderCircle
                          size={14}
                          className={companyClassNames(authClassNames("animate-spin"))}
                          aria-hidden
                        />
                      ) : verified ? (
                        <Check size={14} aria-hidden />
                      ) : null}
                      {verified
                        ? '인증완료'
                        : verification.busy
                          ? '확인 중'
                          : sendCooldown
                            ? `${sendCooldown}초 후`
                            : '인증하기'}
                    </button>
                  )}
                </div>
              </FormField>
            );
          })}
          <fieldset
            className={companyClassNames(authClassNames("pb-signup-page-agreements"))}
            aria-label="약관 동의"
          >
            <label>
              <input
                type="checkbox"
                disabled={verification.busy || busy}
                checked={agreements.every(Boolean)}
                onChange={(e) =>
                  setAgreements(terms.map(() => e.target.checked))
                }
              />
              전체 동의
            </label>
            {terms.map((term, i) => (
              <div className={companyClassNames(authClassNames("agreementRow"))} key={term}>
                <label>
                  <input
                    type="checkbox"
                    disabled={verification.busy || busy}
                    checked={agreements[i]}
                    required
                    onChange={(e) =>
                      setAgreements(
                        agreements.map((value, index) =>
                          index === i ? e.target.checked : value,
                        ),
                      )
                    }
                  />
                  {term}
                </label>
                <TextLink
                  className={companyClassNames(authClassNames("flex-none text-caption font-medium text-muted-foreground underline underline-offset-3"))}
                  href={i === 0 ? '/terms' : '/privacy'}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={term + ' 보기'}
                >
                  보기
                </TextLink>
              </div>
            ))}
          </fieldset>
          {saveError && (
            <p className={companyClassNames(authClassNames("authFormError"))} role="alert">
              {saveError}
            </p>
          )}
          <Button
            type="submit"
            disabled={
              !ready ||
              busy ||
              !verified ||
              Object.values(errors).some(Boolean) ||
              !agreements[0] ||
              !agreements[1]
            }
            aria-busy={busy}
          >
            {busy && <Motion preset="spin"><span className={companyClassNames(authClassNames("pb-login-login-spinner"))} aria-hidden /></Motion>}
            다음
          </Button>
          <footer>
            이미 계정이 있나요? <TextLink href="/login">로그인</TextLink>
          </footer>
        </form>
      </Right>
    </Layout>
  );
}
