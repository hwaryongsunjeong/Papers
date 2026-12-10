// 학습 로그 정형 문서(통합본·학부모용) 만들기.
// 기획서 v8: 정형 문서는 생성 즉시 승인되고 수정할 수 없다. 생성·저장·승인은 Document 서비스가 맡는다.
// 서버 계약이 없어 프리뷰에서는 저장하지 않고 만든 결과만 돌려준다.
import { todayLabel } from '../utils/format';

export type LearningDocumentRequest =
  | { kind: 'lms_summary'; range: string; scope: string }
  | { kind: 'lms_parent'; learnerId: string; consent: boolean };
export type CreatedLearningDocument = {
  id: string;
  kind: LearningDocumentRequest['kind'];
  title: string;
};

// DEFAULT: 기획서 v8 문서 제목 규칙.
export const learningDocumentTitle = (
  request: LearningDocumentRequest,
  now = new Date(),
) =>
  request.kind === 'lms_summary'
    ? `학습 로그 통합본 — ${todayLabel(now)}`
    : `${request.learnerId} 학습 리포트 — ${todayLabel(now)}`;

export async function createPreviewLearningDocument(
  request: LearningDocumentRequest,
  now = new Date(),
): Promise<CreatedLearningDocument> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return {
    id: `preview-${request.kind}-${now.getTime()}`,
    kind: request.kind,
    title: learningDocumentTitle(request, now),
  };
}
