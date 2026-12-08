'use client';
import { useEffect, useRef, useState } from 'react';
import type { QueryKey } from '@tanstack/react-query';
import { MailPlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  InviteFormError,
  useInviteBatch,
} from '@/features/company/hooks/use-roster-mutations';
import { isValidEmail } from '@/features/company/schemas/roster';
import { mergeEmails } from '@/features/company/utils/roster';
import { CompanyError, companyDialog } from './CompanyUi';

/** 관리자 초대: 이메일을 칩으로 모아 한 번에 보낸다(최대 50명). */
export function InviteDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
  accountId,
  companyId,
  rosterKey,
  operationRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
  accountId: string;
  companyId: string;
  rosterKey: QueryKey;
  operationRef: { current: string | null };
}) {
  const [emails, setEmails] = useState<string[]>([]),
    [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const invite = useInviteBatch({
    accountId,
    companyId,
    rosterKey,
    operationRef,
  });
  const busy = invite.isPending;
  // 형식 오류면 입력칸으로 돌아간다. 보내는 동안 막혔던 입력칸이 다시 열린 뒤(렌더 후)에 옮긴다.
  useEffect(() => {
    if (invite.error instanceof InviteFormError) inputRef.current?.focus();
  }, [invite.error]);
  function add(value: string) {
    setEmails((current) => mergeEmails(current, value));
    setInput('');
    invite.reset();
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) onOpenChange(value);
      }}
    >
      <DialogContent
        className={companyDialog}
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogTitle>관리자 초대</DialogTitle>
        <DialogDescription>
          이메일을 쉼표로 구분해 여러 명을 초대하세요.
        </DialogDescription>
        <form
          className="grid min-w-0 gap-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            const all = mergeEmails(emails, input);
            setEmails(all);
            setInput('');
            invite.mutate(all, {
              onSuccess: () => {
                setEmails([]);
                onOpenChange(false);
              },
            });
          }}
        >
          <label
            className="mt-1 text-[13px] font-semibold"
            htmlFor="invite-emails"
          >
            초대할 이메일
          </label>
          <div className="flex min-h-[104px] min-w-0 flex-wrap content-start gap-[7px] rounded-xl border border-[#dcd9e2] p-3 focus-within:border-[#a56476] focus-within:shadow-[0_0_0_3px_#7a1f2e0a]">
            {emails.map((address) => (
              <span
                key={address}
                data-invalid={!isValidEmail(address)}
                className="inline-flex max-w-full items-center gap-1.5 rounded-[7px] bg-[#f5e9ee] px-2 py-[5px] text-[12px] text-[#742b40] [overflow-wrap:anywhere] data-[invalid=true]:bg-[#fff0ee] data-[invalid=true]:text-[#b33428] data-[invalid=true]:outline data-[invalid=true]:outline-[#e9a8a8]"
              >
                {address}
                <button
                  type="button"
                  className="grid size-[18px] min-w-[18px] place-items-center rounded-[4px]"
                  aria-label={address + ' 삭제'}
                  disabled={busy}
                  onClick={() => {
                    setEmails((v) => v.filter((s) => s !== address));
                    inputRef.current?.focus();
                  }}
                >
                  <X size={13} />
                </button>
              </span>
            ))}
            <input
              ref={inputRef}
              id="invite-emails"
              className="h-[30px] min-w-[120px] flex-1 border-0 bg-transparent text-[13px] shadow-none outline-0"
              inputMode="email"
              autoComplete="off"
              value={input}
              disabled={busy}
              placeholder="name@company.com"
              onChange={(e) => {
                const value = e.target.value;
                if (value.includes(',')) add(value);
                else setInput(value);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (/[,\n;]/.test(text)) {
                  e.preventDefault();
                  add(input + text);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && input.trim()) {
                  e.preventDefault();
                  add(input);
                }
                if (e.key === 'Backspace' && !input && emails.length)
                  setEmails((v) => v.slice(0, -1));
              }}
            />
          </div>
          <p className="-mt-2 text-[12px] text-[#7d7885]">
            가입 링크를 각 이메일로 보내드려요. 최대 50명.
          </p>
          {invite.error && (
            <CompanyError>
              {invite.error.message || '초대장을 보내지 못했어요.'}
            </CompanyError>
          )}
          <DialogFooter className="mt-1.5">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              취소
            </Button>
            <Button disabled={busy || (!emails.length && !input.trim())}>
              <MailPlus size={15} />
              {busy
                ? '초대 준비 중…'
                : `${emails.length + (input.trim() ? 1 : 0)}명 초대`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
