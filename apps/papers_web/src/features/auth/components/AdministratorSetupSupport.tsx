'use client';
import type { z } from 'zod';
import type { setupSchema } from '@/features/company/schemas/invitations';
import { readAdministratorSetup } from '@/features/company/api/invitations';
import { authClassNames } from '@/features/auth/components/authStyles';

import Link from 'next/link';

import { useQuery } from '@tanstack/react-query';

import { type Account } from '@/lib/api/client';
import { apiKey } from '@/lib/api/query-client';
import { Button } from '@/components/ui';

export type Setup = z.infer<typeof setupSchema>;
export function useSetup(
  account: Account | undefined,
  companyId: string | undefined,
  watch = false,
) {
  const path = '/companies/' + companyId + '/administrator-setup';
  return useQuery({
    queryKey: apiKey(account?.user?.id ?? '', 'identity', path),
    queryFn: ({ signal }) => readAdministratorSetup(companyId!, signal),
    enabled: !!account?.user && !!companyId,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (q) =>
      watch && q.state.data?.state === 'invited' ? 15000 : false,
    refetchIntervalInBackground: false,
  });
}
export function AdministratorSetupNotice({ account }: { account: Account }) {
  const company = account.companies?.find((c) => c.role === 'executive');
  const query = useSetup(
    account,
    company?.policyVersion === 2 ? undefined : company?.id,
  );
  const owned = account.companies?.find((c) => c.isOwner);
  if (owned)
    return (
      <div
        className={authClassNames(
          'administratorSetupNotice flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9d7de] bg-[#fdf7f9] px-5 py-4',
        )}
      >
        <div>
          <strong className={'text-sm text-[#7a1f2e]'}>
            {owned.name} 관리자 관리
          </strong>
          <p className={'mt-2 text-xs text-muted-foreground'}>
            관리자를 초대하고 사원 권한을 설정하세요.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href={`/companies/${owned.id}/administrators`}>
            관리자 관리
          </Link>
        </Button>
      </div>
    );
  if (!company || !query.data?.canInvite || query.data.state === 'complete')
    return null;
  return (
    <div
      className={authClassNames(
        'administratorSetupNotice flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e9d7de] bg-[#fdf7f9] px-5 py-4',
      )}
    >
      <div>
        <strong className={'text-sm text-[#7a1f2e]'}>
          {query.data.state === 'invited'
            ? '관리자 초대 수락을 기다리고 있어요'
            : '회사 관리자를 등록해 주세요'}
        </strong>
        <p className={'mt-2 text-xs text-muted-foreground'}>
          {query.data.state === 'invited'
            ? '관리자가 초대를 수락한 뒤 스페이스를 만들고 임원님을 참여자로 초대할 수 있어요.'
            : '별도 관리자 계정을 먼저 등록해 주세요. 관리자가 스페이스를 만들고 임원님을 참여자로 초대할 수 있어요.'}
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href={'/onboarding/administrator?company=' + company.id}>
          관리자 등록 확인
        </Link>
      </Button>
    </div>
  );
}
