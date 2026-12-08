'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { Motion } from '@/components/common/Motion';

import { useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { emailError } from './AuthControls';
import type { useEmailVerification } from '@/features/auth/hooks/useEmailVerification';

function CodeDigits({
  verification: v,
}: {
  verification: ReturnType<typeof useEmailVerification>;
}) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(''));
  const [failed, setFailed] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const submitting = useRef(false);
  const disabled = v.busy || v.verified || v.seconds <= 0;
  function focus(index: number) {
    inputs.current[index]?.focus();
    inputs.current[index]?.select();
  }
  async function submit(next: string[]) {
    const code = next.join('');
    if (submitting.current || disabled || !/^\d{6}$/.test(code)) return;
    submitting.current = true;
    const result = await v.action('verify', code);
    submitting.current = false;
    if (result?.state !== 'verified') {
      setFailed(true);
      requestAnimationFrame(() => focus(0));
    }
  }
  function insert(index: number, value: string) {
    if (disabled) return;
    const numbers = value.replace(/\D/g, '').slice(0, 6);
    if (value && !numbers) return;
    const next = failed ? Array<string>(6).fill('') : [...digits];
    const start = numbers.length === 6 ? 0 : index;
    if (!numbers) next[index] = '';
    else
      [...numbers].forEach((digit, offset) => {
        if (start + offset < 6) next[start + offset] = digit;
      });
    setDigits(next);
    setFailed(false);
    v.clearError();
    v.setCode(next.join(''));
    if (numbers) focus(Math.min(start + numbers.length, 5));
    if (next.every(Boolean)) void submit(next);
  }
  return (
    <Motion preset="shake" enabled={failed && !v.verified}>
      <div
        className={authClassNames('otpDigits')}
        data-invalid={failed && !v.verified}
        data-verified={v.verified}
        role="group"
        aria-label="6자리 인증번호"
        aria-describedby="otp-feedback"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(element) => {
              inputs.current[index] = element;
            }}
            aria-label={`인증번호 ${index + 1}번째 자리`}
            aria-invalid={failed && !v.verified}
            aria-describedby="otp-feedback"
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={6}
            value={digit}
            disabled={disabled}
            autoFocus={index === 0}
            onFocus={(e) => e.currentTarget.select()}
            onClick={(e) => e.currentTarget.select()}
            onMouseUp={(e) => e.preventDefault()}
            onChange={(e) => insert(index, e.target.value)}
            onPaste={(e) => {
              e.preventDefault();
              insert(index, e.clipboardData.getData('text'));
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                focus(
                  Math.max(
                    0,
                    Math.min(5, index + (e.key === 'ArrowLeft' ? -1 : 1)),
                  ),
                );
              } else if (e.key === 'Backspace' && !digit && index > 0) {
                e.preventDefault();
                insert(index - 1, '');
                focus(index - 1);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                void submit(digits);
              }
            }}
          />
        ))}
      </div>
    </Motion>
  );
}

export function EmailVerification({
  email,
  verification: v,
}: {
  email: string;
  verification: ReturnType<typeof useEmailVerification>;
}) {
  const pending = v.proof?.state === 'pending';
  return (
    <section
      className={authClassNames('otpForm')}
      aria-label="이메일 인증"
      aria-busy={v.busy}
    >
      {(pending || v.verified) && (
        <CodeDigits key={v.proof?.challengeId} verification={v} />
      )}
      <div
        id="otp-feedback"
        className={authClassNames('otpFeedback')}
        aria-live="polite"
      >
        {v.verified ? (
          <span className={authClassNames('otpConfirmed')}>
            이메일 인증 완료
          </span>
        ) : v.error ? (
          <span role="alert">
            {v.duplicate ? '이미 가입한 이메일이에요.' : v.error}
          </span>
        ) : v.busy ? (
          <span className={authClassNames('otpChecking')}>
            <LoaderCircle size={14} className={'animate-spin'} aria-hidden />{' '}
            확인 중
          </span>
        ) : pending && v.seconds <= 0 ? (
          <span>인증번호가 만료됐어요. 새 번호를 받아 주세요.</span>
        ) : pending ? (
          <time aria-label="인증번호 유효 시간">
            {Math.floor(v.seconds / 60)}:
            {String(v.seconds % 60).padStart(2, '0')}
          </time>
        ) : null}
      </div>
      {!v.verified && (
        <div className={authClassNames('otpActions')}>
          <button
            type="button"
            disabled={
              v.busy || !!emailError(email) || v.cooldown > 0 || v.duplicate
            }
            onClick={() => void v.action('request')}
          >
            {v.cooldown
              ? `다시 받기 · ${v.cooldown}초`
              : pending
                ? '인증번호 다시 받기'
                : '인증번호 받기'}
          </button>
          {v.error && !v.duplicate && (
            <button
              type="button"
              disabled={v.busy}
              onClick={() => void v.action('status')}
            >
              상태 확인
            </button>
          )}
        </div>
      )}
      {!v.verified && v.proof?.delivery === 'local' && (
        <a
          className={authClassNames('otpLocal')}
          href="http://127.0.0.1:4030"
          target="_blank"
          rel="noreferrer"
        >
          개발용 메일함 열기 ↗
        </a>
      )}
    </section>
  );
}
