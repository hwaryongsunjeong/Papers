import { createLabSnapshot } from '@/features/ai-lab/utils/report';
import { demoModels } from '@/features/ai-lab/utils/models';
import { stages, type DepartmentDocument } from '../schemas/board';
// DEFAULT: 화면 합의를 위한 교육 회사 예시. 실제 문서/API 응답과 분리한다.
export const departmentDocuments: DepartmentDocument[] = (
  ['service', 'lab'] as const
).flatMap((department) => {
  const titles =
    department === 'service'
      ? [
          '신규 강좌 운영 계획',
          '콘텐츠 검수 체크리스트',
          '주간 서비스 운영 보고',
          '학습자 문의 대응 개선안',
          '서비스 장애 대응 회고',
        ]
      : [
          '바둑이 평가 계획서',
          '모델 비교 실험 설계',
          '주간 연구 진행 보고',
          '평가 데이터 검수 회의록',
          '모델 운영 가이드',
        ];
  return [
    ...stages.map((status, i): DepartmentDocument => ({
      id: `v8-${department}-${i + 1}`,
      department,
      kind: 'general',
      status,
      title: titles[i],
      author: i % 2 ? '김민서' : '이서준',
      updatedAt: '2026-12-08T09:00:00+09:00',
      reason:
        status === '반려'
          ? '대상 기간과 담당자별 후속 일정을 보완해 주세요.'
          : '',
      body: `## 개요\n${titles[i]}에 대한 진행 내용을 정리합니다.\n\n## 논의 사항\n담당자별 진행 상황과 확인이 필요한 항목을 공유합니다.\n\n## 다음 할 일\n검토 의견을 반영하고 다음 회의에서 결과를 공유합니다.`,
    })),
    {
      id: `v8-${department}-report`,
      department,
      kind: department === 'service' ? 'lms_summary' : 'lab_report',
      status: '확정',
      title:
        department === 'service'
          ? '학습 로그 통합본 — 2026.12.08'
          : '바둑이 후보 모델 비교 분석 보고서',
      author: '김민서',
      updatedAt: '2026-12-08T10:00:00+09:00',
      reason: '',
      ...(department === 'lab'
        ? {
            labReport: {
              ...createLabSnapshot(
                demoModels.slice(0, 3),
                'demo_subject_questions.csv',
                true,
              ),
              createdAt: '2026-12-08T10:00:00+09:00',
            },
          }
        : {}),
      body: '자동 생성 보고서의 화면 예시입니다.\n\n실제 학습 로그와 실험 결과는 백엔드 연결 후 제공됩니다.',
    },
  ];
});
