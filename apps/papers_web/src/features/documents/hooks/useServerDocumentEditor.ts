'use client';

import { useState } from 'react';
import type { DocumentSession } from '../utils/documentSession';
export function useServerDocumentEditor(
  state: DocumentSession,
  onBack: () => void,
) {
  const {
    account,
    members,
    doc,
    setDoc,
    busy,
    dirty,
    setDirty,
    conflict,
    setConflict,
    comments,
    history,
    editorActions,
    space,
    canEdit,
    run,
    canLeave,
    loadSpace,
    openDocument,
    save,
    transition,
    update,
    replyTo,
    commentBody,
    uncertainComment,
    discardComment,
  } = state;
  const [tab, setTab] = useState('문서 정보');
  const [dialog, setDialog] = useState<'request' | 'approve' | 'reject' | null>(
    null,
  );
  const [reason, setReason] = useState('');
  // The typed reason survives a failed request; it is dropped once the document
  // leaves review or the reviewer cancels.
  if (reason && doc && doc.status !== 'review') setReason('');

  const name = (id: string) =>
    id === account.user!.id
      ? account.user!.name
      : (members.find((m) => m.id === id)?.name ?? '구성원');
  // Same rule as the Document API: the assigned reviewer who still leads here.
  const reviewing =
    doc.status === 'review' &&
    doc.reviewerId === account.user.id &&
    space.role === 'leader';
  const templateName =
    state.templates.find((t) => t.id === doc.templateId)?.name ?? '템플릿 없음';
  const others = members.filter(
    (m) => m.status === 'active' && m.id !== account.user!.id,
  );
  const showThread =
    !!comments.length ||
    !!doc.currentReason ||
    !!replyTo ||
    !!commentBody ||
    !!uncertainComment;

  function leave() {
    if (!canLeave()) return;
    discardComment();
    setDoc(null);
    setDirty(false);
    setConflict(false);
    onBack();
  }
  function removeDraft() {
    if (!window.confirm('이 초안을 삭제할까요?')) return;
    void run(async () => {
      await state.deleteDocumentMutation({
        spaceId: space.id,
        id: doc.id,
        version: doc.version,
      });
      discardComment();
      setDoc(null);
      setDirty(false);
      await loadSpace(space!);
      onBack();
    });
  }
  return {
    state,
    onBack,
    doc,
    space,
    account,
    busy,
    dirty,
    conflict,
    canEdit,
    save,
    update,
    openDocument,
    transition,
    editorActions,
    history,
    name,
    reviewing,
    templateName,
    others,
    showThread,
    tab,
    setTab,
    dialog,
    setDialog,
    reason,
    setReason,
    leave,
    removeDraft,
  };
}
export type ServerEditorState = ReturnType<typeof useServerDocumentEditor>;
