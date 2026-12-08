'use client';

import { useRef, useState } from 'react';
import { improvementComments } from '@/features/workspace/__fixtures__/fixtures';
import type { Doc, DocComment } from '@/features/documents/utils/document';
import type { FormEvent } from 'react';
export function useDocumentComments({
  doc,
  space,
  id,
  reviewer,
  author,
  save,
  currentViewer,
}: {
  currentViewer?: { name: string; role: string; readOnly?: boolean };
  doc: Doc;
  space: string;
  id: string;
  reviewer: string;
  author: string;
  save: (comments: Doc['comments']) => boolean;
}) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [error, setError] = useState('');
  const [previewViewer, setViewer] = useState('리뷰어');
  const viewer = currentViewer?.role ?? previewViewer;
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const sourceSample = space === 'demo' && id === '로딩 시간 최적화 개선 보고';
  const comments: DocComment[] = doc.comments.map((entry, index) => {
    const comment =
      typeof entry === 'string'
        ? (sourceSample
            ? improvementComments.find((c) => c.text === entry)
            : undefined) || {
            id: 'legacy-' + index,
            author: '작성자 미기록',
            role: '',
            text: entry,
          }
        : entry;
    return sourceSample && comment.id === 'sample-author'
      ? { ...comment, replyTo: 'sample-reviewer' }
      : comment;
  });
  if (
    doc.reason &&
    !comments.some((c) => c.kind === 'rejection' && c.text === doc.reason)
  ) {
    comments.push({
      id:
        'rejection-' +
        Array.from(doc.reason).reduce(
          (hash, c) => (hash * 31 + c.charCodeAt(0)) | 0,
          0,
        ),
      author: reviewer,
      role: '리뷰어',
      text: doc.reason,
      kind: 'rejection',
    });
  }
  const actor =
    currentViewer?.name ??
    (viewer === '작성자' ? author : viewer === '참조자' ? doc.cc[0] : reviewer);
  const canComment =
    !currentViewer?.readOnly &&
    ['리뷰어', '참조자'].includes(viewer) &&
    !!actor &&
    actor !== author;
  const roots = comments.filter(
    (c) => !c.replyTo || !comments.some((parent) => parent.id === c.replyTo),
  );
  const selected = roots.find((c) => c.id === replyTo);
  const canReply =
    !currentViewer?.readOnly &&
    viewer === '작성자' &&
    !!selected &&
    !comments.some((c) => c.replyTo === selected.id);
  const canEdit = (comment: DocComment) =>
    !currentViewer?.readOnly &&
    !!actor &&
    comment.author === actor &&
    comment.role === viewer &&
    comment.kind !== 'rejection';
  function updateComment(id: string, value: string) {
    const comment = comments.find((item) => item.id === id);
    if (!comment || !canEdit(comment) || !value.trim()) return false;
    if (value.trim() === comment.text) return true;
    if (
      !save(
        comments.map((item) =>
          item.id === id
            ? {
                ...item,
                text: value.trim(),
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      )
    ) {
      setError('수정 내용을 저장하지 못했어요. 다시 시도해 주세요.');
      return false;
    }
    setError('');
    return true;
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    if (replyTo ? !canReply : !canComment) {
      setError(
        replyTo
          ? '작성자만 댓글당 답글 하나를 남길 수 있어요.'
          : '리뷰어와 참조자만 코멘트를 남길 수 있어요.',
      );
      return;
    }
    const next: DocComment = {
      id: crypto.randomUUID(),
      author: actor,
      role: viewer,
      text: text.trim(),
      createdAt: new Date().toISOString(),
      ...(replyTo ? { replyTo } : {}),
    };
    if (!save([...comments, next])) {
      setError(
        '저장하지 못했어요. 입력한 내용은 유지돼요. 다시 시도해 주세요.',
      );
      return;
    }
    setText('');
    setReplyTo('');
    setError('');
    requestAnimationFrame(() => {
      const target = document.getElementById('comment-' + next.id);
      if (list.current && target) {
        const offset =
          target.getBoundingClientRect().top -
          list.current.getBoundingClientRect().top;
        list.current.scrollTop += offset - 40;
      }
    });
  }
  return {
    doc,
    space,
    id,
    reviewer,
    author,
    save,
    text,
    setText,
    replyTo,
    setReplyTo,
    error,
    setError,
    viewer,
    setViewer,
    input,
    list,
    comments,
    actor,
    canComment,
    roots,
    selected,
    canReply,
    submit,
    canEdit,
    updateComment,
  };
}
export type DocumentCommentsState = ReturnType<typeof useDocumentComments>;
