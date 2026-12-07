'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { useSignupPreview } from '@/features/auth/model/authPreview';
import { useSignupDraft } from '@/features/auth/model/SignupDraftProvider';
import { EmailVerification } from '@/features/auth/components/EmailVerification';
import { useEmailVerification } from '@/features/auth/model/useEmailVerification';

export default function Page() {
  const draft = useSignupPreview();
  const signup = useSignupDraft();
  const router = useRouter();
  const requestedEmail = signup.form?.email || draft.email;
  const verification = useEmailVerification(requestedEmail || undefined);
  const email = requestedEmail || verification.proof?.email || '';
  useEffect(() => {
    if (!verification.verified) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const timer = window.setTimeout(
      () => router.replace('/signup'),
      reduced ? 350 : 1900,
    );
    return () => window.clearTimeout(timer);
  }, [verification.verified, router]);
  return (
    <Layout>
      <Panel className="pb-verify-email-page-art">
        <h2>
          반가운 시작,
          <br />
          Papers와 함께
        </h2>
        <p>함께 쓰고, 나누고, 더 나은 일을 만들어요.</p>
      </Panel>
      <Right>
        <div className="pb-otp-page">
          <Link href="/signup" className="pb-otp-back">
            <ArrowLeft size={17} aria-hidden /> 회원가입
          </Link>
          <div className="pb-otp-symbol" aria-hidden="true">
            <span
              className="pb-otp-envelope"
              data-hidden={verification.verified}
            >
              <Mail size={28} strokeWidth={1.5} />
            </span>
            <svg
              className="pb-otp-success"
              data-complete={verification.verified}
              viewBox="0 0 64 64"
              fill="none"
            >
              <circle
                className="pb-otp-circle"
                cx="32"
                cy="32"
                r="27"
                pathLength="1"
              />
              <path
                className="pb-otp-check"
                d="m20 32 8 8 16-17"
                pathLength="1"
              />
            </svg>
          </div>
          <header>
            <h1>
              {verification.verified
                ? '인증이 완료됐어요'
                : verification.proof?.state === 'pending'
                  ? '인증번호를 보냈어요'
                  : '이메일을 확인해 주세요'}
            </h1>
            <p>{email || '이메일을 먼저 입력해 주세요.'}</p>
          </header>
          <EmailVerification email={email} verification={verification} />
        </div>
      </Right>
    </Layout>
  );
}
