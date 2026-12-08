import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Invite } from '@/features/company/schemas/roster';
import { CompanyError, companyDialog } from './CompanyUi';

export type Confirmation = { invite: Invite; action: 'resend' | 'revoke' };

/** 초대 다시 보내기·취소 확인 */
export function InviteConfirmDialog({
  confirmation,
  busy,
  error,
  onClose,
  onConfirm,
  onCloseAutoFocus,
}: {
  confirmation: Confirmation | null;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const resend = confirmation?.action === 'resend';
  return (
    <Dialog
      open={!!confirmation}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className={companyDialog}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle>
          {resend ? '초대장을 다시 보낼까요?' : '초대를 취소할까요?'}
        </DialogTitle>
        <DialogDescription>
          기존 초대 링크는 사용할 수 없어요.
        </DialogDescription>
        {error && <CompanyError>{error}</CompanyError>}
        <DialogFooter className="mt-1.5">
          <Button variant="outline" disabled={busy} onClick={onClose}>
            돌아가기
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              if (confirmation && !busy) onConfirm();
            }}
          >
            {busy ? '처리 중…' : resend ? '다시 보내기' : '초대 취소'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
