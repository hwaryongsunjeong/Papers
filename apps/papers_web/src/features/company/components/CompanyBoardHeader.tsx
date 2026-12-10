'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { useRef } from 'react';
import Link from 'next/link';
import { Building2, MailPlus, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui';
import type { RosterMode } from '@/features/company/schemas/roster';
import { useEnter } from '@/lib/motion/use-enter';
import { roundIcon } from './CompanyUi';

const summaryLabel =
  'text-xs text-[#71717d] max-narrow:text-xs max-narrow:whitespace-nowrap';

/** 머리글·탭·요약. 데이터는 props로만 받는다. */
export function CompanyBoardHeader({
  mode,
  companyId,
  companyName,
  owner,
  admin,
  count,
  pending,
  onInvite,
}: {
  mode: RosterMode;
  companyId: string;
  companyName?: string;
  owner: boolean;
  admin: boolean;
  count?: number;
  pending: number;
  onInvite: () => void;
}) {
  const path = '/companies/' + companyId;
  const summary = useRef<HTMLDivElement>(null);
  useEnter(summary);
  const tab =
    'flex items-center gap-2 border-b-2 border-transparent px-0.5 py-3 text-base text-[#71717d] no-underline aria-[current=page]:border-primary aria-[current=page]:font-[650] aria-[current=page]:text-primary';
  return (
    <>
      <header className="mb-7 flex items-center justify-between gap-6 max-narrow:flex-col max-narrow:items-start max-narrow:gap-4">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="flex items-center gap-[7px] text-xs leading-[1.6] text-[#71717d]">
            <Building2 size={14} />
            {companyName}
          </p>
          <PageTitle className="mx-0 mt-2 mb-2.5 text-3xl font-[750] tracking-[-1px] max-narrow:text-3xl">
            {mode === 'administrators' ? '관리자 관리' : '사원 관리'}
          </PageTitle>
          <p className="text-base leading-[1.6] text-[#71717d] max-narrow:text-sm">
            {mode === 'administrators'
              ? '함께 회사를 운영할 관리자를 초대하고 업무 권한을 관리해요.'
              : '팀의 역할과 참여 스페이스를 한곳에서 관리해요.'}
          </p>
        </div>
        {/* data-company-actions: 대화상자를 닫을 때 돌아갈 곳이 없으면 여기로 포커스를 보낸다 */}
        <div
          className="min-w-0 shrink-0 [overflow-wrap:anywhere]"
          data-company-actions
        >
          {mode === 'administrators' ? (
            <Button onClick={onInvite}>
              <MailPlus size={16} />
              관리자 초대
            </Button>
          ) : (
            <Button asChild>
              <Link href={'/spaces/new?company=' + companyId}>
                스페이스 만들기
              </Link>
            </Button>
          )}
        </div>
      </header>
      <nav
        className="mb-6 flex gap-6 border-b border-[#e9e8ed]"
        aria-label="회사 관리 메뉴"
      >
        {owner && (
          <Link
            className={tab}
            aria-current={mode === 'administrators' ? 'page' : undefined}
            href={path + '/administrators'}
          >
            <ShieldCheck size={16} />
            관리자
          </Link>
        )}
        {admin && (
          <Link
            className={tab}
            aria-current={mode === 'employees' ? 'page' : undefined}
            href={path + '/employees'}
          >
            <Users size={16} />
            사원
          </Link>
        )}
      </nav>
      <div
        ref={summary}
        className="mb-6 flex items-center gap-4 rounded-[18px] border border-[#eee5e8] bg-[linear-gradient(115deg,#fbf6f7,#fafafa)] px-6 py-[22px] max-narrow:gap-3 max-narrow:p-4"
      >
        <span className={roundIcon()}>
          {mode === 'administrators' ? (
            <ShieldCheck size={22} />
          ) : (
            <Users size={22} />
          )}
        </span>
        <div className="grid gap-[3px]">
          <strong className="text-2xl leading-[1.2]">
            {count ?? '—'}
            <small className="ml-[5px] text-sm font-medium">명</small>
          </strong>
          <span className={summaryLabel}>
            {mode === 'administrators' ? '등록된 관리자' : '회사 사원'}
          </span>
        </div>
        {mode === 'administrators' && (
          <div className="ml-6 grid gap-[3px] border-l border-[#e7dce0] pl-[30px] max-narrow:ml-auto max-narrow:pl-3">
            <strong className="text-2xl leading-[1.2]">{pending}</strong>
            <span className={summaryLabel}>초대 대기</span>
          </div>
        )}
      </div>
    </>
  );
}
