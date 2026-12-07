'use client';

import {
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ChangeEvent,
} from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from '@/features/auth/api/session';
import { api, type Account } from '@/lib/api/client';
import Link from 'next/link';
import { Clock3, Check } from 'lucide-react';
import { Layout, Right, Panel } from '@/components/common/AuthLayout';
import {
  AuthBrand,
  emailError,
  passwordError,
} from '@/features/auth/components/AuthControls';
import { TextLink } from '@/components/common/TextLink';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/common/FormField';

const subscribe = () => () => {};
const previewSession = () => {
  try {
    return sessionStorage.getItem('pb-auth-preview-signed-in') === 'true';
  } catch {
    return false;
  }
};
type Field = 'email' | 'name' | 'password' | 'confirm';
export function AccountFlow({
  kind,
  token,
}: {
  kind: 'forgot' | 'reset' | 'invite';
  token?: string;
}) {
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
  const [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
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
    if (field === 'name')
      return values.name.trim() ? '' : '이름을 입력해 주세요.';
    if (field === 'password')
      return preview
        ? passwordError(values.password)
        : values.password.length >= 12 && values.password.length <= 128
          ? ''
          : '비밀번호는 12~128자로 입력해 주세요.';
    return values.confirm && values.confirm === values.password
      ? ''
      : '비밀번호가 일치하지 않아요.';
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
    setBusy(true);
    if (!preview) {
      setServerError('');
      try {
        if (!invite)
          throw new Error(
            '이메일을 통한 비밀번호 재설정은 아직 준비 중이에요. 로그인한 계정의 보안 설정에서는 비밀번호를 변경할 수 있어요.',
          );
        const current = await api<Account>('identity', '/auth/me');
        await api(
          'identity',
          '/invites/' + encodeURIComponent(token ?? '') + '/accept',
          {
            method: 'POST',
            csrf: current.csrfToken,
            body: current.user
              ? { email: current.user.email }
              : {
                  email: values.email,
                  name: values.name,
                  password: values.password,
                },
          },
        );
        setValues((old) => ({ ...old, password: '', confirm: '' }));
        await session.refresh();
        router.push('/');
      } catch (e) {
        setServerError(e instanceof Error ? e.message : '참여하지 못했어요.');
      } finally {
        setBusy(false);
      }
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    setBusy(false);
    if (invite) {
      try {
        sessionStorage.setItem('pb-auth-preview-signed-in', 'true');
        sessionStorage.setItem('pb-auth-preview-invite', token || '');
      } catch {
        /* Only preview navigation depends on this form. */
      }
      setValues((old) => ({ ...old, password: '', confirm: '' }));
      router.push('/');
    } else if (reset) {
      setValues((old) => ({ ...old, password: '', confirm: '' }));
      router.push('/login?reset=preview');
    } else setDone(true);
  }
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
          className={
            'pb-components-account-flow-content' + (invite ? ' authInvite' : '')
          }
        >
          <AuthBrand />
          {expired && <Clock3 className="expired-icon" size={24} aria-hidden />}
          <h1>{title}</h1>
          {expired ? (
            <>
              <p className="authDescription">
                {invite
                  ? '이 링크로는 더 이상 참여할 수 없어요. 스페이스 관리자에게 초대를 다시 보내 달라고 요청해 주세요.'
                  : '새 비밀번호 재설정 링크를 요청해 주세요.'}
              </p>
              {invite && preview && <InvitationCard />}
              <div className="authExpiredActions">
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
                <p className="authFootnote">
                  재초대가 필요하면 관리자에게 문의해 주세요.
                </p>
              )}
            </>
          ) : done ? (
            <>
              <p className="notice" role="status">
                등록된 이메일이라면 재설정 안내를 받을 수 있어요.
              </p>
            </>
          ) : (
            <>
              <p className="authDescription">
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
                <p role="alert" className="notice">
                  {serverError}
                </p>
              )}
              {!preview && !invite && (
                <p className="notice">이메일 재설정 기능은 준비 중이에요.</p>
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
                    <ul className="passwordRules" aria-label="비밀번호 규칙">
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
                  <label className="authAgreement">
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
                    <span className="pb-login-login-spinner" aria-hidden />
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

function InvitationCard() {
  return (
    <div className="notice authInvitationCard">
      <span aria-hidden>테트</span>
      <div>
        <b>라온게임즈 · 테트리스RPG</b>
        <p>이승열님이 직원으로 초대했어요</p>
      </div>
    </div>
  );
}
