import type { EditorBlock } from '@/features/editor/components/editorSchema';
// DEFAULT: v8 「템플릿·보고서 양식·블록」. Legacy seeds remain available only for existing documents.
const definitions = [
  ['meeting', '회의록', '공통', '일시·참석자|안건|논의|결정 사항|액션 아이템'],
  [
    'weekly',
    '주간 업무 보고',
    '공통',
    '이번 주 한 일|다음 주 계획|이슈·요청|핵심 지표',
  ],
  [
    'monthly',
    '월간 운영 보고서',
    '공통',
    '요약|수강·완료·퀴즈 지표|주요 이슈|다음 달 계획',
  ],
  [
    'incident',
    '서비스 장애·이슈 회고',
    '공통',
    '타임라인|영향 범위(학습자 수·강좌)|원인|조치|재발 방지',
  ],
  [
    'release',
    '릴리스 노트',
    '공통',
    '버전·일자|신규 기능·콘텐츠|변경|알려진 문제|영향받는 학습자',
  ],
  [
    'analysis',
    '학습 데이터 분석 요청서',
    '공통',
    '목적|대상 기간·학습자 익명 ID|필요 지표|사용할 CSV|기한',
  ],
  [
    'course-plan',
    '강좌 기획서',
    '서비스팀',
    '개요(대상 학습자·목표)|커리큘럼(영상·퀴즈 구성)|성과 지표|일정|리스크',
  ],
  [
    'course-report',
    '강좌 성과 보고서',
    '서비스팀',
    '강좌 정보|진도율|퀴즈 결과|학습자 피드백|개선안',
  ],
  [
    'content-review',
    '콘텐츠 검수 체크리스트',
    '서비스팀',
    '영상 품질|자막·오탈자|퀴즈 정답·해설|접근성|검수자 확인',
  ],
  [
    'learner-support',
    '학습자 문의·CS 기록',
    '서비스팀',
    '접수 일시|학습자 익명 ID|증상|원인|조치|재발 방지',
  ],
  [
    'consent',
    '개인정보·학부모 동의 점검표',
    '서비스팀',
    '수집 항목|동의 상태|전송 이력 확인|보관·파기 기한|점검자',
  ],
  [
    'model-plan',
    'AI 모델 평가 계획서',
    'LAB팀',
    '평가 목적|비교 모델 A·B·C|평가용 CSV 설명|평가지표·선정 기준(미정)|일정',
  ],
];
export const educationTemplates = definitions.map(
  ([id, name, scope, headings]) => ({
    id: `education-${id}`,
    name,
    scope,
    kind: name,
    label: scope,
    description: headings.replaceAll('|', ' · '),
    author: 'Papers',
    color:
      scope === '서비스팀'
        ? '#237866'
        : scope === 'LAB팀'
          ? '#6952A3'
          : '#506580',
    background:
      scope === '서비스팀'
        ? '#E7F4EF'
        : scope === 'LAB팀'
          ? '#F0EBFA'
          : '#EDF1F6',
    previewSections: headings.split('|'),
    uses: 0,
    aliases: [] as string[],
    usable: true,
  }),
);
export function templatesForDepartment(space: string) {
  return educationTemplates.filter(
    (t) =>
      t.scope === '공통' ||
      t.scope ===
        (space === 'lab'
          ? 'LAB팀'
          : space === 'service'
            ? '서비스팀'
            : t.scope),
  );
}
const table = (
  headers: string[],
  rows: string[][] = [headers.map(() => '')],
): EditorBlock => ({
  type: 'table',
  content: {
    type: 'tableContent',
    rows: [headers, ...rows].map((cells) => ({ cells })),
  },
});
const paragraph = (content: string): EditorBlock => ({
  type: 'paragraph',
  content,
});
export const educationBlocks: {
  name: string;
  group: string;
  description: string;
  content: () => EditorBlock[];
}[] = [
  {
    name: 'KPI 카드',
    group: '학습 지표',
    description: '지표 수치와 전기 대비 변화를 기록해요.',
    content: () => [
      table(
        ['지표', '현재 수치', '전기 대비'],
        [
          ['수강 수', '', ''],
          ['완료율', '', ''],
          ['평균 퀴즈 점수', '', ''],
        ],
      ),
    ],
  },
  {
    name: '강좌 정보 카드',
    group: '강좌·학습',
    description: '강좌명, 영상·퀴즈 수와 대상을 정리해요.',
    content: () => [table(['강좌명', '영상 수', '퀴즈 수', '대상 학습자'])],
  },
  {
    name: '진도율 막대',
    group: '학습 지표',
    description: '0~100%의 학습 진행률을 표시해요.',
    content: () => [
      {
        type: 'educationMetric',
        props: { label: '진도율', value: 0, mode: 'progress' },
      },
    ],
  },
  {
    name: '퀴즈 결과 표',
    group: '강좌·학습',
    description: '익명 ID별 응시 횟수와 점수를 기록해요.',
    content: () => [
      table(
        ['학습자 익명 ID', '응시 횟수', '점수(0~100)'],
        [['learner-001', '', '']],
      ),
    ],
  },
  {
    name: '점수 배지',
    group: '학습 지표',
    description: '퀴즈 점수 등 0~100 지표를 표시해요.',
    content: () => [
      {
        type: 'educationMetric',
        props: { label: '퀴즈 점수', value: 0, mode: 'score' },
      },
    ],
  },
  {
    name: '모델 비교 표',
    group: 'AI LAB',
    description: '모델 A·B·C와 미정인 평가 기준을 정리해요.',
    content: () => [
      table(
        ['구분', '모델', '평가지표(미정)', '결과'],
        [
          ['A', '', '미정', ''],
          ['B', '', '미정', ''],
          ['C', '', '미정', ''],
        ],
      ),
    ],
  },
  {
    name: '상태 뱃지',
    group: '업무 기록',
    description: '진행중·완료·보류 상태를 표시해요.',
    content: () => [{ type: 'pbStatus', props: { value: '진행 중' } }],
  },
  {
    name: '학습자 피드백 인용',
    group: '강좌·학습',
    description: '피드백과 학습자 익명 ID를 기록해요.',
    content: () => [
      { type: 'quote', content: '학습자 피드백을 입력하세요. — learner-001' },
    ],
  },
  {
    name: '결정 기록',
    group: '업무 기록',
    description: '결정·이유·담당·일자를 함께 남겨요.',
    content: () => [table(['결정', '이유', '담당', '일자'])],
  },
  {
    name: '액션 아이템',
    group: '업무 기록',
    description: '할 일과 담당자, 기한을 기록해요.',
    content: () => [
      { type: 'checkListItem', content: '할 일 · 담당: 미정 · 기한: 미정' },
    ],
  },
  {
    name: '개인정보 주의 콜아웃',
    group: '개인정보',
    description: '실명·이메일 대신 익명 ID를 사용하세요.',
    content: () => [
      {
        type: 'pbPanel',
        props: { tone: 'warning' },
        children: [
          paragraph(
            '학습자의 실명·이메일을 입력하지 마세요. 익명 ID만 사용해 주세요.',
          ),
        ],
      },
    ],
  },
];
export function educationBlockContent(name: string) {
  return educationBlocks.find((b) => b.name === name)?.content();
}
export function educationTemplateContent(
  value: string,
): EditorBlock[] | undefined {
  const template = educationTemplates.find(
    (t) => t.id === value || t.name === value,
  );
  if (!template) return;
  const special: Record<string, string> = {
    '핵심 지표': 'KPI 카드',
    '수강·완료·퀴즈 지표': 'KPI 카드',
    '강좌 정보': '강좌 정보 카드',
    진도율: '진도율 막대',
    '퀴즈 결과': '퀴즈 결과 표',
    '학습자 피드백': '학습자 피드백 인용',
    '결정 사항': '결정 기록',
    '액션 아이템': '액션 아이템',
    '비교 모델 A·B·C': '모델 비교 표',
  };
  return template.previewSections.flatMap((heading): EditorBlock[] => [
    { type: 'heading', props: { level: 2 }, content: heading },
    ...(educationBlockContent(special[heading]) ??
      (template.id === 'education-content-review'
        ? [
            {
              type: 'checkListItem' as const,
              content: `${heading} 확인 · 담당: 미정`,
            },
          ]
        : [
            paragraph(
              heading.includes('미정') ? 'AI 담당과 협의 후 입력하세요.' : '',
            ),
          ])),
  ]);
}
