'use client';
import { useMutation } from '@tanstack/react-query';
import { toast } from '@/store/toast-store';
import { previewLogRows } from '../__fixtures__/previewLearning';
import {
  createPreviewLearningDocument,
  type CreatedLearningDocument,
  type LearningDocumentRequest,
} from '../api/documents';
import { buildCsv, csvFileName } from '../utils/csv';
import { effectiveFilter, type LearningFilter } from '../utils/filters';
import type { LearningCalendar } from '../utils/format';

/** 문서를 만든 뒤 띄우는 안내. 학부모용인데 동의가 없으면 전송이 막혔다고 덧붙인다. */
export const documentCreatedMessage = (
  doc: CreatedLearningDocument,
  request: LearningDocumentRequest,
) =>
  `${doc.title}을(를) 만들었어요. 프리뷰라 실제로 저장되지는 않아요.` +
  (request.kind === 'lms_parent' && !request.consent
    ? ' 보호자 동의가 없어 학부모 전송은 막혀 있어요.'
    : '');

/**
 * 통합본·학부모용 문서 만들기(프리뷰).
 * 서버 모드의 useApiMutation 연결은 Document 계약이 생긴 뒤에 한다(계약 필요 문서 참고).
 * 실패해도 대화상자의 선택값은 화면이 그대로 들고 있다(여기서 지우지 않는다).
 */
export function useCreateLearningDocument(
  onCreated?: (doc: CreatedLearningDocument) => void,
) {
  return useMutation({
    mutationFn: (request: LearningDocumentRequest) =>
      createPreviewLearningDocument(request),
    onSuccess: (doc, request) => {
      toast.success(documentCreatedMessage(doc, request));
      onCreated?.(doc);
    },
    onError: () => toast.error('문서를 만들지 못했어요. 다시 시도해 주세요.'),
  });
}

/** 현재 필터 범위의 로그 행(프리뷰: 가짜 로그). 화면과 같은 필터(effectiveFilter)를 쓴다. */
export function learningCsvRows(filter: LearningFilter, cal: LearningCalendar) {
  const f = effectiveFilter(filter);
  return previewLogRows({
    startDate: cal.weeks[f.from].start,
    endDate: cal.weeks[f.to].end,
    device: f.device,
    learner: f.learner,
    track: f.track,
    level: f.level,
  });
}

/** 현재 필터 범위의 로그를 CSV로 내려받는다(프리뷰: 가짜 로그). 내려받은 행 수를 돌려준다. */
export function downloadLearningCsv(
  filter: LearningFilter,
  cal: LearningCalendar,
  now = new Date(),
) {
  const rows = learningCsvRows(filter, cal);
  const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = csvFileName(now);
  link.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
