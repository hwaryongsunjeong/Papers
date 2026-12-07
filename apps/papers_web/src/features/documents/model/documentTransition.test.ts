import { expect, it } from 'vitest';
import { transition, type Doc } from '@/features/documents/model/useDocument';

const draft: Doc = {
  title: '측정 결과',
  body: '',
  status: '작성한 문서',
  reviewer: '',
  priority: '보통',
  cc: [],
  reason: '',
  comments: [],
};

it('검토 요청과 반려에 필요한 입력을 검사한다', () => {
  expect(transition(draft, '검토대기')).toBeNull();
  expect(transition(draft, '확정')).toBeNull();
  const review = transition(draft, '검토대기', '정하린')!;
  expect(transition(review, '반려', review.reviewer, '  ')).toBeNull();
});

it('기존 반려 문서를 재요청하면 이전 사유를 보존하고 확정 상태의 현재 사유를 비운다', () => {
  const rejected = {
    ...draft,
    status: '반려',
    reason: '기기별 수치가 필요해요.',
  };
  const review = transition(rejected, '검토대기', '정하린')!;
  const approved = transition(review, '확정')!;
  expect(approved.history).toEqual([rejected.reason]);
  expect(approved.reason).toBe('');
  expect(approved.status).toBe('확정');
});
