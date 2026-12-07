'use client';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import {
  AuthBrand,
  PasswordInput,
} from '@/features/auth/components/AuthControls';
import {
  passwordErrors,
  passwordRuleText,
  type PasswordErrors,
  type PasswordInput as Fields,
} from '@/features/auth/model/passwordRule';
import { useMustChangePassword } from '@/features/auth/model/useMustChangePassword';

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;
const fields: { id: keyof Fields; label: string; autoComplete: string }[] = [
  { id: 'current', label: '현재 비밀번호', autoComplete: 'current-password' },
  { id: 'next', label: '새 비밀번호', autoComplete: 'new-password' },
  { id: 'confirm', label: '새 비밀번호 확인', autoComplete: 'new-password' },
];

/** 기획서 v7 5장: 임시 비밀번호로 로그인하면 변경을 마치기 전까지 이 화면에만 머문다. */
export function ChangePassword() {
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  const router = useRouter();
  const [mustChange, setMustChange] = useMustChangePassword();
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [busy, setBusy] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const value = (id: keyof Fields) =>
      (form.elements.namedItem(id) as HTMLInputElement).value;
    const next = passwordErrors({
      current: value('current'),
      next: value('next'),
      confirm: value('confirm'),
    });
    setErrors(next);
    const first = fields.find((field) => next[field.id]);
    if (first) {
      (form.elements.namedItem(first.id) as HTMLInputElement).focus();
      return;
    }
    // DEFAULT: 화면 단계라 서버 저장 없이 상태만 해제한다.
    setBusy(true);
    form.reset();
    setMustChange(false);
    router.push('/');
  }
  return (
    <Layout>
      <Panel>
        <h2>
          <span>
            새 비밀번호로
            <br />
            시작해요
          </span>
        </h2>
        <p>
          <span>안전하게 쓰려면 처음 받은 비밀번호를 바꿔 주세요.</span>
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
            <h1>비밀번호 변경</h1>
            <p>
              {mustChange
                ? '임시 비밀번호로 로그인했어요. 비밀번호를 바꿔야 다른 화면으로 갈 수 있어요.'
                : '현재 비밀번호를 확인한 뒤 새 비밀번호로 바꿔요.'}
            </p>
          </header>
          {fields.map(({ id, label, autoComplete }) => (
            <FormField key={id} id={id} label={label} error={errors[id]}>
              <PasswordInput
                id={id}
                name={id}
                disabled={!ready || busy}
                required
                autoComplete={autoComplete}
                aria-invalid={!!errors[id]}
                aria-describedby={
                  errors[id]
                    ? id + '-message'
                    : id === 'next'
                      ? 'password-rule'
                      : undefined
                }
                onChange={() =>
                  setErrors((old) => ({ ...old, [id]: undefined }))
                }
              />
            </FormField>
          ))}
          <p id="password-rule" className="text-sm text-muted-foreground">
            {passwordRuleText}
          </p>
          <Button type="submit" disabled={!ready || busy} aria-busy={busy}>
            비밀번호 변경
          </Button>
        </form>
      </Right>
    </Layout>
  );
}
