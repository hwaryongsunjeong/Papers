'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { Motion } from '@/components/common/Motion';

import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui';

import type { AdministratorSetupFormState } from '../hooks/useAdministratorSetupFormState';
export function AdministratorSetupConfirmDialog(
  model: AdministratorSetupFormState,
) {
  const {
    setEmail,
    setEditingInvite,
    setError,
    setLink,
    setNotice,
    confirm,
    setConfirm,
    cancelButton,
    focusRequestedRef,
    dialogCancelledRef,
    finished,
    focusStage,
    createInvitation,
  } = model;
  return (
    <Dialog
      open={!!confirm && !finished}
      onOpenChange={(open) => {
        if (!open) setConfirm(null);
      }}
    >
      <Motion preset="stage" enabled={!!confirm && !finished}>
        <DialogContent
          className={authClassNames('administratorConfirm')}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelButton.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            focusStage(dialogCancelledRef.current);
          }}
        >
          <DialogTitle>
            {confirm === 'replace'
              ? '새 초대 링크를 만들까요?'
              : '다른 관리자를 초대할까요?'}
          </DialogTitle>
          <DialogDescription>
            {confirm === 'replace'
              ? '기존 링크는 사용할 수 없어요.'
              : '현재 링크를 먼저 복사해 주세요.'}
          </DialogDescription>
          <DialogFooter>
            <Button
              ref={cancelButton}
              variant="outline"
              onClick={() => setConfirm(null)}
            >
              취소
            </Button>
            <Button
              onClick={() => {
                if (confirm === 'replace') void createInvitation(true);
                else {
                  focusRequestedRef.current = true;
                  dialogCancelledRef.current = false;
                  setConfirm(null);
                  setLink('');
                  setEmail('');
                  setNotice('');
                  setError(undefined);
                  setEditingInvite(false);
                }
              }}
            >
              {confirm === 'replace' ? '새 링크 만들기' : '다음 초대'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Motion>
    </Dialog>
  );
}
