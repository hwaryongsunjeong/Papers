'use client';
import { EditorSaveError } from '@/features/editor/components/EditorLayout';

import { DocumentHistory } from './DocumentReadLayout';
import { Button } from '@/components/ui';
import { type ServerDocument } from '@/lib/api/client';
import { statusLabel } from '../utils/serverDocument';
import type { ServerEditorState } from '../hooks/useServerDocumentEditor';
export function ServerDocumentConflict(model: ServerEditorState) {
  const { doc, conflict, openDocument } = model;
  const conflictNotice = conflict && (
    <EditorSaveError>
      <div className="writeSaveError" role="alert">
        현재 입력은 유지됩니다. 최신 문서를 불러오면 현재 입력을 버립니다.
        <Button variant="outline" onClick={() => openDocument(doc.id)}>
          최신 문서 불러오기
        </Button>
      </div>
    </EditorSaveError>
  );
  return conflictNotice;
}
export function ServerDocumentHistory(model: ServerEditorState) {
  const { history } = model;
  const reviewHistory = !!history.length && (
    <DocumentHistory>
      <summary>검토 이력</summary>
      {history.map((h) => (
        <p key={h.id}>
          {statusLabel[h.fromStatus as ServerDocument['status']]} →{' '}
          {statusLabel[h.toStatus as ServerDocument['status']]} {h.reason}
        </p>
      ))}
    </DocumentHistory>
  );
  return reviewHistory;
}
