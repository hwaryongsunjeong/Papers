'use client';

import type { EditorActions } from '@/features/editor/components/RichEditor';
import { useCustomTemplates } from '@/features/catalog/hooks/useCustomTemplates';
import { decodeDocumentId } from '@/features/documents/utils/documentCatalog';
import { useDocument } from '@/features/documents/hooks/useDocument';
import { transition, type Doc } from '@/features/documents/utils/document';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useEditorDraft } from '@/features/editor/hooks/useEditorDraft';
import { useReadReports } from '@/features/reports/hooks/useReadReports';
import { useStored } from '@/features/workspace/hooks/useStored';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/__fixtures__/reviewMembers';
export function usePreviewDocument({
  base,
  space,
  id: routeId,
  edit,
  params,
}: {
  base: string;
  space: string;
  id: string;
  edit: boolean;
  params: Record<string, string>;
}) {
  const [profile] = useStored('profile', { name: '이승열' });
  const [members] = useStored<ReviewMember[]>(
    base + '/members',
    initialReviewMembers,
  );
  const [requestError, setRequestError] = useState('');
  const [custom] = useCustomTemplates(space);
  const id = decodeDocumentId(routeId);
  useReadReports(space, edit ? undefined : 'docs/' + id);
  const href = base + '/docs/' + encodeURIComponent(id);
  const router = useRouter();
  const [savedDoc, setDoc] = useDocument(space, id, params);
  const [leaveTo, setLeaveTo] = useState('');
  const draft = useEditorDraft(savedDoc, setDoc, !!leaveTo);
  const doc = edit ? draft.doc : savedDoc;
  const validReviewer = members.some(
    (member) => member.name === doc.reviewer && member.role === '팀장',
  );
  const [tab, setTab] = useState(
      params.tab || (params.block ? '블록' : '문서 정보'),
    ),
    [candidate, setCandidate] = useState(
      params.confirm === '성과보고'
        ? 'performance-report'
        : params.confirm || '',
    ),
    [reason, setReason] = useState(''),
    [comment, setComment] = useState(''),
    [message, setMessage] = useState(
      params.requested ? '검토를 요청했어요' : '',
    );
  const editorActions = useRef<EditorActions | null>(null);
  const [chosenDialog, setDialog] = useState<
    'action' | 'finished' | 'closed' | 'request' | 'leave' | null
  >(null);
  const dialog =
    chosenDialog ??
    ((edit && params.confirm) ||
    (!edit && params.reject && doc.status === '검토대기')
      ? 'action'
      : !edit && params.done && doc.status === '반려'
        ? 'finished'
        : 'closed');
  function update(change: Partial<Doc>) {
    const next = { ...doc, ...change };
    return edit ? draft.update(change) : setDoc(next);
  }
  function move(target: string, reason = '') {
    if (target === '검토대기' && !validReviewer) {
      setRequestError('현재 팀장 중에서 리뷰어를 다시 선택해 주세요.');
      return false;
    }
    const next = transition(doc, target, doc.reviewer, reason);
    return next ? (edit ? draft.save(next) : setDoc(next)) : false;
  }
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    if (!edit || !draft.dirty) return;
    const guardLink = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === '_blank' ||
        link.hasAttribute('download') ||
        link.dataset.saveBeforeNavigation
      )
        return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname)
        return;
      event.preventDefault();
      event.stopPropagation();
      setLeaveTo(url.pathname + url.search + url.hash);
      setDialog('leave');
    };
    document.addEventListener('click', guardLink, true);
    return () => document.removeEventListener('click', guardLink, true);
  }, [edit, draft.dirty]);
  return {
    base,
    space,
    edit,
    params,
    profile,
    requestError,
    setRequestError,
    custom,
    id,
    href,
    router,
    leaveTo,
    setLeaveTo,
    draft,
    doc,
    validReviewer,
    tab,
    setTab,
    candidate,
    setCandidate,
    reason,
    setReason,
    comment,
    setComment,
    message,
    setMessage,
    editorActions,
    dialog,
    setDialog,
    update,
    move,
  };
}
export type PreviewDocumentState = ReturnType<typeof usePreviewDocument>;
