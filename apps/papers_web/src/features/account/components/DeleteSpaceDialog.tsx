'use client';

import { Button } from '@/components/ui';

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { inputClass } from '@/features/workspace/model/fields';
import { SettingsField } from '@/features/account/components/SettingsFields';

import type { ServerSettingsState } from '../hooks/useServerSettingsState';
export function DeleteSpaceDialog(model: ServerSettingsState) {
 const { savedSpace, busy, deleteOpen, setDeleteOpen, confirmName, setConfirmName, deleteError, deleteSpaceDialogOnSubmit } = model;
 return (
<WorkspaceDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!busy) setDeleteOpen(open);
        }}
        title="스페이스를 삭제할까요?"
      >
        <form
          method="post"
          className="mt-5 space-y-5"
          onSubmit={deleteSpaceDialogOnSubmit}
        >
          <p className="text-sm leading-6 text-muted-foreground">
            이 스페이스의 문서에 더 이상 접근할 수 없어요. 삭제하려면{' '}
            <strong className="break-words text-foreground">
              {savedSpace?.name}
            </strong>
            을 입력해 주세요.
          </p>
          <SettingsField label="스페이스 이름 확인">
            <input
              className={inputClass}
              disabled={busy}
              required
              maxLength={120}
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              autoComplete="off"
            />
          </SettingsField>
          {deleteError && (
            <p role="alert" className="text-sm text-red-700">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button
              disabled={busy}
              variant="outline"
              type="button"
              onClick={() => setDeleteOpen(false)}
            >
              취소
            </Button>
            <Button
              disabled={busy || confirmName.trim() !== savedSpace?.name}
              type="submit"
            >
              {busy ? '삭제 중…' : '삭제하기'}
            </Button>
          </div>
        </form>
      </WorkspaceDialog>
 );
}
