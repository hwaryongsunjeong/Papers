'use client';
import { useRef, useState } from 'react';
import type { Doc } from '@/features/documents/utils/document';
import { toast } from '@/store/toast-store';
import { draftSchema, type Stage } from '../schemas/board';
import { canEditDocument, canReadDocument } from '../utils/board';
import { useDepartmentDocuments } from './useDepartmentDocuments';
import { useUnsavedNavigation } from './useUnsavedNavigation';
type Properties = Pick<Doc, 'priority' | 'reviewer' | 'cc' | 'templateId'>;
type Content = Pick<Doc, 'body' | 'sections'>;
export function useDepartmentViewer(id: string) {
  const repository = useDepartmentDocuments();
  const found = repository.documents.find((d) => d.id === id);
  const doc =
    found && canReadDocument(repository.identity, found) ? found : undefined;
  const [editing, setEditing] = useState(false);
  const [title, updateTitle] = useState('');
  const [properties, setProperties] = useState<Properties>({
    priority: '보통',
    reviewer: '',
    cc: [],
  });
  const [content, updateContent] = useState<Content>({ body: '' });
  const propertiesRef = useRef(properties);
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
    (title !== doc.title ||
      JSON.stringify(properties) !==
        JSON.stringify({
          priority: doc.priority ?? '보통',
          reviewer: doc.reviewer ?? '',
          cc: doc.cc ?? [],
          templateId: doc.templateId,
        }) ||
      content.body !== doc.body ||
      JSON.stringify(content.sections) !== JSON.stringify(doc.sections));
  function save() {
    const parsed = draftSchema.safeParse(draftRef.current);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return false;
    }
    if (
      !repository.edit(id, {
        ...draftRef.current,
        ...propertiesRef.current,
        title: parsed.data.title,
      })
    ) {
      setError('저장하지 못했어요. 내용을 확인하고 다시 시도해 주세요.');
      return false;
    }
    draftRef.current.title = parsed.data.title;
    updateTitle(parsed.data.title);
    setError('');
    return true;
  }
  const navigation = useUnsavedNavigation(dirty, save, () => setEditing(false));
  return {
    ready: repository.ready,
    doc,
    properties,
    navigation,
    save,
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
      draftRef.current = { ...draftRef.current, ...value };
      propertiesRef.current = { ...propertiesRef.current, templateId };
      setProperties(propertiesRef.current);
      updateContent(value);
      return true;
    },
    updateProperties(change: Partial<Properties>) {
      propertiesRef.current = { ...propertiesRef.current, ...change };
      setProperties(propertiesRef.current);
      return true;
    },
    setTitle(value: string) {
      draftRef.current.title = value;
      updateTitle(value);
    },
    setContent(value: Content) {
      draftRef.current = { ...draftRef.current, ...value };
      updateContent(value);
      return true;
    },
    beginEdit() {
      if (!doc || !canEdit) return;
      draftRef.current = {
        title: doc.title,
        body: doc.body,
        sections: doc.sections,
      };
      propertiesRef.current = {
        priority: doc.priority ?? '보통',
        reviewer: doc.reviewer ?? '',
        cc: doc.cc ?? [],
        templateId: doc.templateId,
      };
      setProperties(propertiesRef.current);
      updateTitle(doc.title);
      updateContent({ body: doc.body, sections: doc.sections });
      setError('');
      setEditing(true);
    },
    finish() {
      navigation.request(() => setEditing(false));
    },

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
