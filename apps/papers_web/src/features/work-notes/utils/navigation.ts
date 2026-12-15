import type { DepartmentDocument } from '@/features/department/schemas/board';
import { canReadDocument } from '@/features/department/utils/board';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { findWorkNote, type WorkNoteSlug } from './notes';

export function recommendedNotes(identity: PreviewIdentity) {
  const slugs: WorkNoteSlug[] =
    identity.role === 'ADMIN'
      ? ['reading-reports', 'model-comparison', 'weekly-report']
      : identity.department === 'lab'
        ? ['model-comparison', 'review-ready', 'weekly-report']
        : ['weekly-report', 'review-ready', 'reading-reports'];
  return slugs.map((slug) => findWorkNote(slug)!);
}

export type NoteAction = { label: string; href: string; description: string };

export function workNoteActions(
  slug: WorkNoteSlug,
  identity: PreviewIdentity,
  documents: DepartmentDocument[],
): NoteAction[] {
  const department = identity.department ?? 'service';
  const base = `/departments/${department}`;
  const board = {
    label: '팀 문서 확인하기',
    href: `${base}/board`,
    description: '작성·검토 중인 문서를 이어서 확인하세요.',
  };
  const reports = {
    label: '전체 보고함 열기',
    href: '/reports',
    description: '확정된 보고를 부서별로 살펴보세요.',
  };
  const latest = documents
    .filter(
      (doc) =>
        canReadDocument(identity, doc) &&
        doc.status === '확정' &&
        (slug !== 'model-comparison' || doc.kind === 'lab_report'),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const reportAction = latest
    ? {
        label: '최근 확정 보고 읽기',
        href: `/documents/${latest.id}`,
        description: latest.title,
      }
    : null;
  if (identity.role === 'ADMIN')
    return reportAction ? [reportAction, reports] : [reports];
  const template = (id: string, label: string): NoteAction => ({
    label,
    href: `${base}/documents/templates?template=education-${id}`,
    description: '본문 예시를 확인하고 내 문서로 작성해 보세요.',
  });
  if (slug === 'model-comparison' && department === 'lab')
    return [
      {
        label: 'AI LAB에서 비교하기',
        href: '/ai-lab',
        description: '평가 질문을 준비하고 모의 비교 흐름을 확인하세요.',
      },
      template('model-plan', 'AI 모델 평가 계획서 열기'),
    ];
  if (slug === 'reading-reports')
    return reportAction ? [reportAction, board] : [board];
  if (slug === 'model-comparison')
    return [template('analysis', '학습 데이터 분석 요청서 열기'), board];
  const weekly = template('weekly', '주간 업무 보고 양식 열기');
  return slug === 'review-ready' ? [board, weekly] : [weekly, board];
}
