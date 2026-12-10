'use client';
import { PageTitle } from '@/components/common/PageTitle';

import { SkeletonState } from '@/components/common/LoadingState';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useSession } from '@/features/auth/api/session';
import type { Account } from '@/lib/api/client';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { toast } from '@/store/toast-store';
import {
  inviteActionRequest,
  memberRequest,
} from '@/features/company/api/roster';
import { useCompanyRoster } from '@/features/company/hooks/use-company-roster';
import { useReturnFocus } from '@/features/company/hooks/use-return-focus';
import { useRosterChange } from '@/features/company/hooks/use-roster-mutations';
import type { Person, RosterMode } from '@/features/company/schemas/roster';
import {
  filterPeople,
  type EditAction,
  type RosterFilter,
} from '@/features/company/utils/roster';
import { CompanyBoardHeader } from './CompanyBoardHeader';
import { buttonTransition, CompanyError } from './CompanyUi';
import { InviteConfirmDialog, type Confirmation } from './InviteConfirmDialog';
import { InviteDialog } from './InviteDialog';
import { InviteList } from './InviteList';
import { MemberEditDialog, type Editing } from './MemberEditDialog';
import { RosterSection } from './RosterSection';

const board = cn(
  'mx-auto w-full max-w-[1480px] min-w-0 shrink-0 px-2 pt-2 pb-10 text-foreground max-narrow:px-0 max-narrow:pb-8',
  buttonTransition,
);

export function CompanyBoard({ mode }: { mode: RosterMode }) {
  const { companyId } = useParams<{ companyId: string }>(),
    session = useSession();
  if (!session.account?.user)
    return (
      <div className={board}>
        {session.error ? (
          <p role="alert">{session.error.message}</p>
        ) : session.isPending ? (
          <SkeletonState />
        ) : (
          <p>로그인이 필요해요.</p>
        )}
        <Link href="/login">로그인</Link>
      </div>
    );
  return (
    <Board
      key={session.account.user.id + ':' + companyId + ':' + mode}
      mode={mode}
      companyId={companyId}
      account={session.account}
    />
  );
}

/** 회사 관리 화면의 컨테이너: 조회·쓰기 훅과 대화상자 상태를 화면 컴포넌트에 잇는다. */
function Board({
  mode,
  companyId,
  account,
}: {
  mode: RosterMode;
  companyId: string;
  account: Account;
}) {
  const accountId = account.user!.id;
  const roster = useCompanyRoster({ account, companyId, mode });
  const { data, choicesLoading, choicesFailed } = roster;
  const [filter, setFilter] = useState<RosterFilter>({
    search: '',
    role: 'all',
    space: 'all',
  });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // 같은 요청을 다시 보낼 때 서버가 중복 처리하지 않도록 쓰는 requestId
  const operationRef = useRef<string | null>(null);
  const focus = useReturnFocus(
    '[data-company-actions] button:not(:disabled), [data-company-actions] a',
  );
  const change = useRosterChange({
    accountId,
    rosterKey: roster.key,
    onConflict: () => {
      setEditing(null);
      setConfirmation(null);
    },
  });
  const busy = change.isPending;
  const changeError = change.error
    ? change.error.message || '저장하지 못했어요.'
    : undefined;

  function openInvite() {
    focus.capture();
    setInviteOpen(true);
  }
  function openEdit(person: Person, action: EditAction) {
    if (action === 'move') {
      operationRef.current = crypto.randomUUID();
      if (choicesLoading || choicesFailed) return;
    }
    focus.capture();
    change.reset();
    setEditing({
      person,
      action,
      choices: { spaces: roster.availableSpaces, teams: data?.teams ?? [] },
    });
  }
  function closeEdit() {
    change.reset();
    setEditing(null);
  }
  function openConfirm(next: Confirmation) {
    if (next.action === 'resend') operationRef.current = crypto.randomUUID();
    focus.capture();
    change.reset();
    setConfirmation(next);
  }
  function closeConfirm() {
    change.reset();
    setConfirmation(null);
  }

  if (!roster.allowed)
    return (
      <section className={board}>
        <PageTitle>회사 관리</PageTitle>
        <p>
          이 회사의 {mode === 'administrators' ? '대표' : '관리자'}만 사용할 수
          있어요.
        </p>
        <Button asChild variant="outline">
          <Link href="/">홈으로</Link>
        </Button>
      </section>
    );
  return (
    <section className={board}>
      <CompanyBoardHeader
        mode={mode}
        companyId={companyId}
        companyName={roster.company?.name}
        owner={roster.owner}
        admin={roster.admin}
        count={data?.items.length}
        pending={data?.invites.length ?? 0}
        onInvite={openInvite}
      />
      {roster.loadError && (
        <CompanyError>
          {roster.loadError.message}{' '}
          <button onClick={roster.reload}>다시 불러오기</button>
        </CompanyError>
      )}
      {choicesLoading && <SkeletonState compact />}
      <RosterSection
        mode={mode}
        people={filterPeople(data?.items ?? [], filter)}
        loading={roster.query.isPending}
        failed={!data && !!roster.query.error}
        spaces={roster.availableSpaces}
        filter={filter}
        onFilter={setFilter}
        busy={busy}
        choicesLoading={choicesLoading}
        choicesFailed={choicesFailed}
        onEdit={openEdit}
        onInvite={openInvite}
      />
      {mode === 'administrators' && !!data?.invites.length && (
        <InviteList
          invites={data.invites}
          delivery={data.delivery}
          busy={busy}
          onAction={(invite, action) => openConfirm({ invite, action })}
        />
      )}
      <InviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onCloseAutoFocus={focus.restore}
        accountId={accountId}
        companyId={companyId}
        rosterKey={roster.key}
        operationRef={operationRef}
      />
      <MemberEditDialog
        mode={mode}
        editing={editing}
        busy={busy}
        denied={roster.denied}
        canSave={!choicesFailed && !choicesLoading && !!data}
        choicesFailed={choicesFailed}
        error={changeError}
        onClose={closeEdit}
        onReload={roster.reload}
        onCloseAutoFocus={focus.restore}
        onSubmit={(form, teamChoice) => {
          if (!editing) return;
          change.mutate(
            memberRequest({
              companyId,
              mode,
              action: editing.action,
              person: editing.person,
              form,
              teamChoice,
              requestId: operationRef.current,
            }),
            {
              onSuccess: () => {
                closeEdit();
                toast.success('변경 사항을 저장했어요.');
              },
            },
          );
        }}
      />
      <InviteConfirmDialog
        confirmation={confirmation}
        busy={busy}
        error={changeError}
        onClose={closeConfirm}
        onCloseAutoFocus={focus.restore}
        onConfirm={() => {
          if (!confirmation) return;
          change.mutate(
            inviteActionRequest(
              companyId,
              confirmation.invite.id,
              confirmation.action,
              operationRef.current,
            ),
            { onSuccess: closeConfirm },
          );
        }}
      />
    </section>
  );
}
