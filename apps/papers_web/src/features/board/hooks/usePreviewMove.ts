'use client';
import { useState } from 'react';
import { useDocument } from '@/features/documents/hooks/useDocument';
import { transition } from '@/features/documents/utils/document';
import { useStored } from '@/features/workspace/model/useStored';
import {
  initialReviewMembers,
  type ReviewMember,
} from '@/features/documents/__fixtures__/reviewMembers';
import type { Move } from '../utils/board';

export function usePreviewMove(space: string, move: Move, close: () => void) {
  const [doc, save] = useDocument(space, move.id);
  const [members] = useStored<ReviewMember[]>(
    `/spaces/${encodeURIComponent(space)}/members`,
    initialReviewMembers,
  );
  const reviewers = members.filter((member) => member.role === '팀장');
  const [reason, setReason] = useState(''),
    [reviewer, setReviewer] = useState(doc.reviewer),
    [error, setError] = useState('');
  const review = move.target === '검토대기',
    reject = move.target === '반려';
  const validReviewer = reviewers.some((member) => member.name === reviewer);

  return {
    doc,
    reviewers,
    reason,
    setReason,
    reviewer,
    setReviewer,
    error,
    review,
    reject,
    validReviewer,
    submit: () => {
      if (review && !validReviewer) {
        setError('현재 팀장 중에서 리뷰어를 다시 선택해 주세요.');
        return;
      }
      const next = transition(doc, move.target, reviewer, reason);
      if (!next) {
        setError('문서 상태와 입력값을 다시 확인해 주세요.');
        return;
      }
      if (!save(next)) {
        setError('저장 공간을 확인한 뒤 다시 시도해 주세요.');
        return;
      }
      close();
    },
  };
}
