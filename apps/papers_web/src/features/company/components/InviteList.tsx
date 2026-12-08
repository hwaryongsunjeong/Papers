'use client';
import { useRef } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Invite } from '@/features/company/schemas/roster';
import { inviteStatusLabels, parseUtc } from '@/features/company/utils/roster';
import { Pill, roundIcon } from './CompanyUi';
import { useEnter } from '@/lib/motion/use-enter';
import {
  rosterBox,
  rosterEnter,
  rosterHeading,
  rosterToolbar,
} from './RosterSection';

/** 보낸 관리자 초대 목록 */
export function InviteList({
  invites,
  delivery,
  busy,
  onAction,
}: {
  invites: Invite[];
  delivery?: string;
  busy: boolean;
  onAction: (invite: Invite, action: 'resend' | 'revoke') => void;
}) {
  const box = useRef<HTMLElement>(null);
  useEnter(box, rosterEnter);
  return (
    <section ref={box} className={rosterBox}>
      <div className={rosterToolbar}>
        <h2 className={rosterHeading}>
          보낸 초대 <span className="ml-2 text-primary">{invites.length}</span>
        </h2>
        <p className="text-[12px] text-[#71717d]">
          {delivery === 'local'
            ? '개발 메일함에서 확인할 수 있어요.'
            : '초대 수락 상태가 자동으로 갱신돼요.'}
        </p>
      </div>
      <ul className="m-0 list-none p-0">
        {invites.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center gap-3.5 border-t border-[#f0eff3] px-[22px] py-[18px] max-narrow:gap-2.5 max-narrow:p-4"
          >
            <span className={roundIcon({ size: 'sm' })}>
              <Mail size={17} />
            </span>
            <div className="grid min-w-[160px] flex-1 gap-[5px] max-narrow:min-w-[130px]">
              <strong className="text-[13px] [overflow-wrap:anywhere]">
                {invite.email}
              </strong>
              <span className="text-[11px] text-[#7d7987]">
                {parseUtc(invite.expiresAt).toLocaleDateString('ko-KR')}
                까지 유효
              </span>
            </div>
            <Pill error={invite.deliveryStatus === 'failed'}>
              {invite.expired
                ? '기간 만료'
                : (inviteStatusLabels[invite.deliveryStatus] ??
                  invite.deliveryStatus)}
            </Pill>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onAction(invite, 'resend')}
            >
              다시 보내기
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => onAction(invite, 'revoke')}
            >
              취소
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
