'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { SetupStepNumber } from '@/features/auth/components/SetupStepNumber';

import Link from 'next/link';

import { useSearchParams } from 'next/navigation';

import { ArrowRight, Check } from 'lucide-react';
import { Onboarding } from '@/components/common/Onboarding';
import { useSession } from '@/features/auth/api/session';

import { Button } from '@/components/ui';

import { AdministratorSetupNotice } from '@/features/auth/components/AdministratorSetupSupport';
import { useAdministratorSetupFormState } from '../hooks/useAdministratorSetupFormState';
import { AdministratorSetupStage } from './AdministratorSetupStage';
import { AdministratorSetupConfirmDialog } from './AdministratorSetupConfirmDialog';
export function AdministratorSetupForm(
  props: Parameters<typeof useAdministratorSetupFormState>[0],
) {
  const model = useAdministratorSetupFormState(props);
  const {
    session,
    company,
    account,
    query,
    error,
    existingAdmin,
    finished,
    step,
    showError,
  } = model;
  return (
    <Onboarding
      className={authClassNames('administratorSetup')}
      caption={
        <>
          문서 업무와
          <br />
          회사 관리를 나눠요
        </>
      }
      detail="임원은 문서 업무를, 관리자는 구성원과 스페이스 운영을 담당해요."
      title={
        existingAdmin ? '관리자 계정 추가하기' : '관리자 계정을 등록하세요'
      }
      description="회사 운영을 맡길 분을 초대해 주세요."
    >
      <ol
        className={authClassNames('administratorSteps')}
        aria-label="관리자 등록 순서"
      >
        {['이메일 입력', '초대 링크 전달', '관리자 가입'].map((label, i) => (
          <li
            key={label}
            data-active={step === i + 1}
            data-done={step > i + 1 || finished}
            aria-current={step === i + 1 ? 'step' : undefined}
          >
            <SetupStepNumber active={step === i + 1 && !finished}>
              {step > i + 1 || finished ? <Check size={13} /> : i + 1}
            </SetupStepNumber>
            <span>{label}</span>
            {i < 2 && (
              <ArrowRight
                className={authClassNames('administratorStepArrow')}
                size={16}
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
      {(!account || query.isPending) && !session.error && company && (
        <p role="status">등록 상태를 확인하고 있어요.</p>
      )}
      {(session.error || query.error) && (
        <div role="alert" className={authClassNames('administratorError')}>
          <p>{session.error?.message || query.error?.message}</p>
          <Button
            variant="outline"
            onClick={() => {
              void session.refetch();
              void query.refetch();
            }}
          >
            다시 확인
          </Button>
        </div>
      )}
      {account && !company && (
        <p role="alert">
          등록할 회사를 찾지 못했어요. 회사에 소속된 계정으로 로그인해 주세요.
        </p>
      )}
      {showError && (
        <p
          id="administrator-invite-error"
          role="alert"
          className={authClassNames('administratorError')}
        >
          {error?.message}
        </p>
      )}
      <AdministratorSetupStage {...model} />
      <footer className={authClassNames('administratorFooter')}>
        <Button asChild variant="outline">
          <Link href="/">홈으로 이동</Link>
        </Button>
      </footer>
      <AdministratorSetupConfirmDialog {...model} />
    </Onboarding>
  );
}

export function AdministratorSetup() {
  const session = useSession();
  const account = session.account;
  const requested = useSearchParams().get('company');
  const company = requested
    ? account?.companies?.find((c) => c.id === requested)
    : account?.companies?.[0];
  if (company?.policyVersion === 2)
    return (
      <Onboarding
        title="관리자 관리"
        description="여러 관리자를 초대하고 권한을 설정하세요."
        caption="함께 운영하는 회사"
        detail="관리자 관리보드에서 이어가세요."
      >
        <Button asChild>
          <Link href={`/companies/${company.id}/administrators`}>
            관리자 관리보드
          </Link>
        </Button>
      </Onboarding>
    );
  return (
    <AdministratorSetupForm
      key={(account?.user?.id ?? 'anonymous') + ':' + (company?.id ?? '')}
      session={session}
      company={company}
    />
  );
}
export { AdministratorSetupNotice } from '@/features/auth/components/AdministratorSetupSupport';
