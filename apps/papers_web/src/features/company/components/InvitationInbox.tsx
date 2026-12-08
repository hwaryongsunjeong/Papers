'use client';
import { companyClassNames } from "@/features/company/components/companyStyles";

import { Motion } from '@/components/common/Motion';

import { readJson, writeJson } from '@/store/preview-store';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { api } from '@/lib/api/client';
import { refreshSession } from '@/features/auth/api/session';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui';
import {
  pendingInvitationsKey,
  type PendingInvitation,
} from '../api/invitations';
import { InvitationLetter } from './InvitationLetter';
import { openLetter } from '../utils/openLetter';

// The letter flies in once per tab; afterwards the home alarm reopens it.
const seenKey = (userId: string) => 'pb-invitation-seen:' + userId;
function readSeen(userId: string): string[] {
  const value = readJson<unknown>(seenKey(userId), []);
  return Array.isArray(value) ? value : [];
}

export function InvitationInbox({
  userId,
  csrf,
}: {
  userId: string;
  csrf: string;
}) {
  const client = useQueryClient(),
    router = useRouter();
  const query = useQuery({
    queryKey: pendingInvitationsKey(userId),
    queryFn: ({ signal }) =>
      api<{ invitations: PendingInvitation[] }>(
        'identity',
        '/auth/invitations',
        { signal },
      ),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const [seen, setSeen] = useState(() => readSeen(userId));
  const [picked, setPicked] = useState<PendingInvitation | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invitations = query.data?.invitations ?? [];
  const open = openLetter(invitations, {
    picked,
    seen,
    hold: busy || accepted,
  });
  const withdrawn = query.isSuccess && !!picked && !open;

  function remember(id: string) {
    const next = seen.includes(id) ? seen : [...seen, id];
    setSeen(next);
    // Without storage the letter simply flies in again next time.
    writeJson(seenKey(userId), next);
  }
  async function close() {
    if (!open || busy) return;
    remember(open.id);
    setPicked(null);
    setError('');
    if (accepted) {
      setAccepted(false);
      await refreshSession(client).catch(() => undefined);
    }
  }
  async function accept(invite: PendingInvitation) {
    if (busy) return;
    setBusy(true);
    setError('');
    // Keep this letter on screen even after the pending list drops it.
    setPicked(invite);
    try {
      await api('identity', `/auth/invitations/${invite.id}/accept`, {
        method: 'POST',
        csrf,
        body: {},
      });
      setAccepted(true);
      void query.refetch();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : '초대를 수락하지 못했어요.',
      );
      void query.refetch();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {query.isError && !invitations.length && (
        <div className={companyClassNames("inviteAlarm")} role="alert">
          <span>받은 초대를 확인하지 못했어요.</span>
          <Button variant="outline" onClick={() => void query.refetch()}>
            다시 확인
          </Button>
        </div>
      )}
      {withdrawn && (
        <div className={companyClassNames("inviteAlarm")} role="alert">
          <span>취소되었거나 만료된 초대예요.</span>
          <Button variant="outline" onClick={() => setPicked(null)}>
            확인
          </Button>
        </div>
      )}
      {invitations.map((invite) => (
        <div className={companyClassNames("inviteAlarm")} key={invite.id}>
          <Motion preset="ring"><span className={companyClassNames("inviteAlarmIcon")} aria-hidden>
            <Mail size={20} />
          </span></Motion>
          <p>
            <b>초대장이 도착했어요</b>
            <small>{invite.company} 관리자 초대</small>
          </p>
          <Button
            onClick={() => {
              setError('');
              setAccepted(false);
              setPicked(invite);
            }}
          >
            편지 열기
          </Button>
        </div>
      ))}
      <Dialog open={!!open} onOpenChange={(next) => !next && void close()}>
        {open && (
          <DialogContent
            showCloseButton={false}
            onPointerDownOutside={(event) => event.preventDefault()}
            className={companyClassNames("inviteDialog")}
          >
            <DialogTitle className={companyClassNames("sr-only")}>
              {open.company} 관리자 초대장
            </DialogTitle>
            <DialogDescription className={companyClassNames("sr-only")}>
              초대를 수락하면 회사의 관리자로 합류합니다.
            </DialogDescription>
            <InvitationLetter
              key={open.id}
              company={open.company}
              busy={busy}
              error={error}
              accepted={accepted}
              onAccept={() => void accept(open)}
              onLater={() => void close()}
              onVisit={async () => {
                remember(open.id);
                await refreshSession(client).catch(() => undefined);
                router.push(`/companies/${open.companyId}/employees`);
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
