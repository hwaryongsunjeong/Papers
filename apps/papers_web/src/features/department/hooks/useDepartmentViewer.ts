'use client';
import { useEffect, useRef, useState } from 'react';
import type { Doc } from '@/features/documents/utils/document';
import { toast } from '@/store/toast-store';
import { draftSchema, type Stage } from '../schemas/board';
import { canEditDocument, canReadDocument } from '../utils/board';
import { useDepartmentDocuments } from './useDepartmentDocuments';
export function useDepartmentViewer(id: string) {
  const repository = useDepartmentDocuments();
  const found = repository.documents.find((d) => d.id === id);
  const doc =
    found && canReadDocument(repository.identity, found) ? found : undefined;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState<Pick<Doc, 'body' | 'sections'>>({
    body: '',
  });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const canEdit = !!doc && canEditDocument(repository.identity, doc);
  const dirty =
    editing &&
    !!doc &&
    (title !== doc.title ||
      content.body !== doc.body ||
      JSON.stringify(content.sections) !== JSON.stringify(doc.sections));
  const reviewAttemptRef = useRef('');
  useEffect(() => {
    if (
      !doc ||
      repository.identity.role !== 'LEAD' ||
      doc.status !== '검토대기'
    )
      return;
    const key = `${doc.id}:${doc.updatedAt}`;
    if (reviewAttemptRef.current === key) return;
    reviewAttemptRef.current = key;
    repository.transition(doc.id, '검토중');
  }, [doc, repository]);
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const navigate = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (anchor && !window.confirm('저장하지 않은 변경을 버리고 나갈까요?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty]);
  return {
    doc,
    identity: repository.identity,
    editing: editing && canEdit,
    canEdit,
    title,
    setTitle,
    content,
    setContent,
    rejecting,
    setRejecting,
    reason,
    setReason,
    error,
    beginEdit() {
      if (!doc || !canEdit) return;
      setTitle(doc.title);
      setContent({ body: doc.body, sections: doc.sections });
      setError('');
      setEditing(true);
    },
    cancel() {
      if (!dirty || window.confirm('저장하지 않은 변경을 버릴까요?')) {
        setEditing(false);
        setError('');
      }
    },
    save() {
      if (!doc) return;
      const parsed = draftSchema.safeParse({ title, body: content.body });
      if (!parsed.success) {
        setError(parsed.error.issues[0].message);
        return;
      }
      if (repository.edit(id, { ...content, title: parsed.data.title })) {
        setEditing(false);
        setError('');
        toast.success('문서를 저장했어요.');
      }
    },
    changeStatus(target: Stage) {
      if (target === '작성중' && !reason.trim()) {
        setError('반려 사유를 입력해 주세요.');
        return;
      }
      if (repository.transition(id, target, reason)) {
        setRejecting(false);
        setReason('');
        setError('');
        toast.success(
          target === '작성중'
            ? '반려했어요. 작성중으로 돌아갔어요.'
            : `${target} 상태로 변경했어요.`,
        );
      }
    },
  };
}
