'use client';
import { useQuery } from '@tanstack/react-query';
import { ApiError, type Account } from '@/lib/api/client';
import {
  companySpacesQueryOptions,
  rosterKey,
  rosterQueryOptions,
} from '@/features/company/api/roster';
import type { RosterMode } from '@/features/company/schemas/roster';

/** 회사 관리 화면의 조회: 권한, 구성원·초대 목록, 이동할 스페이스 후보 */
export function useCompanyRoster({
  account,
  companyId,
  mode,
}: {
  account: Account;
  companyId: string;
  mode: RosterMode;
}) {
  const userId = account.user!.id;
  const company = account.companies?.find((c) => c.id === companyId),
    owner = !!company?.isOwner,
    admin = !!company?.isAdministrator;
  const allowed =
    company?.policyVersion === 2 && (mode === 'administrators' ? owner : admin);
  const query = useQuery({
    ...rosterQueryOptions(userId, companyId, mode),
    enabled: allowed,
  });
  const spaces = useQuery({
    ...companySpacesQueryOptions(userId, companyId),
    enabled: allowed && admin,
  });
  const denied =
    query.error instanceof ApiError &&
    [401, 403, 404].includes(query.error.status);
  const data = denied ? undefined : query.data;
  const spacesError = mode === 'employees' ? spaces.error : null;
  return {
    company,
    owner,
    admin,
    allowed,
    query,
    data,
    denied,
    key: rosterKey(userId, companyId, mode),
    availableSpaces: data?.spaces ?? spaces.data?.items ?? [],
    loadError: query.error ?? spacesError,
    choicesFailed: !!query.error || !!spacesError,
    choicesLoading: mode === 'employees' && spaces.isPending,
    /** 불러오기 실패 뒤 사용자가 누르는 "다시 불러오기" */
    reload() {
      void query.refetch();
      if (mode === 'employees') void spaces.refetch();
    },
  };
}
