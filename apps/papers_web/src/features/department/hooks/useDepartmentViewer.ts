'use client';
import { useEffect, useRef, useState } from 'react';
import type { Doc } from '@/features/documents/utils/document';
import { toast } from '@/store/toast-store';
import { draftSchema, type Stage } from '../schemas/board';
import { canEditDocument, canReadDocument } from '../utils/board';
import { useDepartmentDocuments } from './useDepartmentDocuments';
type Content = Pick<Doc, 'body' | 'sections'>;
export function useDepartmentViewer(id: string) {
  const repository = useDepartmentDocuments();
  const found = repository.documents.find((d) => d.id === id);
  const doc =
    found && canReadDocument(repository.identity, found) ? found : undefined;
  const [editing, setEditing] = useState(false);
  const [title, updateTitle] = useState('');
  const [content, updateContent] = useState<Content>({ body: '' });
  const draftRef = useRef({
    title: '',
    body: '',
    sections: undefined as Doc['sections'],
  });
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const canEdit = !!doc && canEditDocument(repository.identity, doc);
  const dirty =
    editing &&
    !!doc &&
    (title.trim() !== doc.title ||
      content.body !== doc.body ||
      JSON.stringify(content.sections) !== JSON.stringify(doc.sections));
  // Local persistence is synchronous: each edit is committed before navigation.
  // Invalid titles or storage failures keep the draft visible and warn on leaving.
  function autosave() {
    const parsed = draftSchema.safeParse(draftRef.current);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return false;
    }
    if (
      !repository.edit(id, { ...draftRef.current, title: parsed.data.title })
    ) {
      setError('자동 저장하지 못했어요. 내용을 확인하고 다시 시도해 주세요.');
      return false;
    }
    setError('');
    return true;
  }
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => event.preventDefault();
    const navigate = (event: MouseEvent) => {
      const anchor =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (anchor && !window.confirm('저장되지 않은 변경이 있어요. 나갈까요?')) {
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
    saveComments(comments: Doc['comments']) {
      return repository.saveComments(
        id,
        comments.filter(
          (c): c is Exclude<Doc['comments'][number], string> =>
            typeof c !== 'string',
        ),
      );
    },
    editing: editing && canEdit,
    canEdit,
    title,
    content,
    rejecting,
    setRejecting,
    reason,
    setReason,
    error,
    dirty,
    applyTemplate(templateId: string, value: Content) {
      const next = { ...draftRef.current, ...value, templateId };
      const parsed = draftSchema.safeParse(next);
      if (!parsed.success || !repository.edit(id, next)) {
        setError('양식을 적용하지 못했어요. 제목과 저장 상태를 확인해 주세요.');
        return false;
      }
      draftRef.current = next;
      updateContent(value);
      setError('');
      return true;
    },
    updateProperties(
      change: Pick<Partial<Doc>, 'priority' | 'reviewer' | 'cc' | 'templateId'>,
    ) {
      const saved = repository.edit(id, change);
      if (!saved)
        setError('문서 정보를 저장하지 못했어요. 다시 시도해 주세요.');
      else setError('');
      return saved;
    },
    setTitle(value: string) {
      draftRef.current.title = value;
      updateTitle(value);
      autosave();
    },
    setContent(value: Content) {
      draftRef.current = { ...draftRef.current, ...value };
      updateContent(value);
      return autosave();
    },
    beginEdit() {
      if (!doc || !canEdit) return;
      draftRef.current = {
        title: doc.title,
        body: doc.body,
        sections: doc.sections,
      };
      updateTitle(doc.title);
      updateContent({ body: doc.body, sections: doc.sections });
      setError('');
      setEditing(true);
    },
    finish() {
      if (autosave()) setEditing(false);
    },
    retry: autosave,
    changeStatus(target: Stage) {
      if (target === '반려' && !reason.trim()) {
        setError('반려 사유를 입력해 주세요.');
        return;
      }
      if (repository.transition(id, target, reason)) {
        setRejecting(false);
        setReason('');
        setError('');
        toast.success(
          target === '반려'
            ? '사유와 함께 반려했어요.'
            : `${target} 상태로 변경했어요.`,
        );
      }
    },
  };
}
