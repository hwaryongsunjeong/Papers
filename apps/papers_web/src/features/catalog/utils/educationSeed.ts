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
  ...(['bar', 'line', 'donut'] as const).map((chartType, i) => ({
    name: ['막대 차트', '추이 차트', '도넛 차트'][i],
    group: '학습 지표',
    description: '항목과 수치를 직접 편집하는 차트예요.',
    content: (): EditorBlock[] => [
      {
        type: 'pbChart',
        props: {
          chartType,
          title: chartType === 'donut' ? '문의 유형 분포' : '주간 학습 완료율',
          labels:
            chartType === 'donut' ? '강좌,퀴즈,계정,결제' : '1주,2주,3주,4주',
          values: chartType === 'donut' ? '18,12,8,4' : '68,74,78,82',
          unit: chartType === 'donut' ? '건' : '%',
        },
      },
    ],
  })),
  {
    name: 'KPI 카드',
    group: '학습 지표',
    description: '지표 수치와 전기 대비 변화를 기록해요.',
    content: () => [
      table(
        ['지표', '현재 수치', '전기 대비'],
        [
          ['수강 수', '1,240명', '+128명'],
          ['완료율', '82%', '+4%p'],
          ['평균 퀴즈 점수', '86점', '+3점'],
        ],
      ),
    ],
  },
  {
    name: '강좌 정보 카드',
    group: '강좌·학습',
    description: '강좌명, 영상·퀴즈 수와 대상을 정리해요.',
    content: () => [
      table(
        ['강좌명', '영상 수', '퀴즈 수', '대상 학습자'],
        [['분수와 비율의 기초', '12편', '36문항', '초등 5~6학년']],
      ),
    ],
  },
  {
    name: '진도율 막대',
    group: '학습 지표',
    description: '0~100%의 학습 진행률을 표시해요.',
    content: () => [
      {
        type: 'educationMetric',
        props: { label: '주간 학습 완료율', value: 82, mode: 'progress' },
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
        [
          ['demo-001', '2', '92'],
          ['demo-002', '1', '84'],
          ['demo-003', '3', '88'],
        ],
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
        props: { label: '평균 퀴즈 점수', value: 86, mode: 'score' },
      },
    ],
  },
  {
    name: '모델 비교 표',
    group: 'AI LAB',
    description: '모델 A·B·C의 모의 평가 수치를 비교해요.',
    content: () => [
      table(
        ['구분', '모델', '기본 정확도(모의)', '첫 글자 p95(모의)'],
        [
          ['A', 'Atlas', '76%', '1.30초'],
          ['B', 'Nova', '91%', '0.93초'],
          ['C', 'Lumen', '58%', '1.75초'],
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
      {
        type: 'quote',
        content:
          '분수의 크기를 그림으로 비교하니 계산 원리가 이해됐어요. 연습 문제가 더 있으면 좋겠어요. — demo-002 (가상 피드백)',
      },
    ],
  },
  {
    name: '결정 기록',
    group: '업무 기록',
    description: '결정·이유·담당·일자를 함께 남겨요.',
    content: () => [
      table(
        ['결정', '이유', '담당', '일자'],
        [
          [
            '오답 풀이 영상 3편 추가',
            '비율 단원 정답률 보완',
            '김민서',
            '2026.12.11',
          ],
          [
            '자막 교정 우선 진행',
            '접근성 검수 의견 반영',
            '이서준',
            '2026.12.10',
          ],
        ],
      ),
    ],
  },
  {
    name: '액션 아이템',
    group: '업무 기록',
    description: '할 일과 담당자, 기한을 기록해요.',
    content: () => [
      {
        type: 'checkListItem',
        content: '비율 단원 해설 3편 검수 · 담당: 김민서 · 기한: 2026.12.11',
      },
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
  return [
    {
      type: 'pbPanel',
      props: { tone: 'info' },
      children: [
        paragraph(
          '예시 보고서 · 모든 인물·학습 기록·수치는 가상 데이터입니다. 업무에 맞게 내용을 수정하세요.',
        ),
      ],
    },
    ...(template.id === 'education-monthly' ||
    template.id === 'education-weekly'
      ? (educationBlockContent('추이 차트') ?? [])
      : template.id === 'education-course-report'
        ? [
            {
              type: 'pbChart' as const,
              props: {
                chartType: 'bar' as const,
                title: '단원별 퀴즈 정답률',
                labels: '분수,소수,비율,비례식',
                values: '91,87,76,81',
                unit: '%',
              },
            },
          ]
        : template.id === 'education-learner-support'
          ? (educationBlockContent('도넛 차트') ?? [])
          : []),
    ...template.previewSections.flatMap((heading): EditorBlock[] => [
      { type: 'heading', props: { level: 2 }, content: heading },
      ...(educationBlockContent(special[heading]) ??
        (template.id === 'education-content-review'
          ? [
              {
                type: 'checkListItem' as const,
                props: { checked: heading !== '검수자 확인' },
                content: `${heading} · ${educationExample[heading] ?? '검수 의견 반영 완료'}`,
              },
            ]
          : [
              paragraph(
                educationExample[`${template.id}:${heading}`] ??
                  educationExample[heading] ??
                  '운영 현황을 확인하고 담당자별 후속 조치와 다음 점검 일정을 정리했습니다.',
              ),
            ])),
    ]),
  ];
}
const educationExample: Record<string, string> = {
  '일시·참석자':
    '2026.12.09 10:00–10:40 · 서비스팀 이서준, 김민서 / LAB팀 박지우 · 학습 운영 주간 회의',
  안건: '겨울방학 강좌 공개 준비, 비율 단원 오답 개선, 학습 도우미 답변 품질 점검',
  논의: '비율 단원 정답률이 전체 평균보다 8%p 낮았습니다. 예시 풀이 영상 3편을 추가하고, 학습 도우미가 답을 바로 제시하기 전에 풀이 단계를 안내하도록 개선하기로 했습니다.',
  '이번 주 한 일':
    '분수·비율 강좌 12편의 자막 검수를 마쳤습니다. 학습 문의 42건 중 39건을 해결했고, 반복 문의 6건을 도움말에 반영했습니다.',
  '다음 주 계획':
    '12월 14일 보충 강좌를 공개합니다. 학습 로그 수집을 점검하고 공개 3일 뒤 완료율·오답률 변화를 비교합니다.',
  '이슈·요청':
    '모바일 Safari에서 긴 수식이 잘리는 사례 3건을 확인했습니다. 12월 11일까지 화면 수정 검토를 요청합니다.',
  요약: '11월 신규 수강은 1,240명으로 전월보다 128명 늘었습니다. 강좌 완료율은 82%, 평균 퀴즈 점수는 86점으로 개선됐습니다. 비율 단원 보충 콘텐츠가 다음 달 우선 과제입니다.',
  '주요 이슈':
    '비율 단원 반복 오답이 17%를 차지했습니다. 모바일 영상 재생 문의는 9건으로 전월 대비 5건 줄었습니다.',
  '다음 달 계획':
    '보충 영상 3편과 진단 퀴즈 12문항을 추가합니다. 신규 학습자의 첫 주 이탈 사유를 조사하고 12월 운영 회의에서 결과를 공유합니다.',
  타임라인:
    '12.03 09:10 재생 오류 접수 → 09:18 CDN 캐시 설정 확인 → 09:32 설정 복구 → 09:45 정상 재생 확인',
  '영향 범위(학습자 수·강좌)':
    '가상 장애 사례: 수학 강좌 2개에서 학습자 38명이 35분 동안 영상 시작 지연을 경험했습니다. 학습 진도와 퀴즈 기록의 손실은 없었습니다.',
  원인: '영상 주소를 갱신하는 과정에서 이전 캐시 설정이 남아 일부 기기에서 재시도가 반복됐습니다.',
  조치: '캐시 설정을 복구하고 영향받은 강좌를 확인했습니다. 문의한 학습자에게 정상화 안내를 전달했습니다.',
  '재발 방지':
    '배포 전 모바일 3종 환경에서 영상 시작을 점검합니다. 운영 담당 김민서가 다음 두 차례 배포의 확인 결과를 기록합니다.',
  '버전·일자': 'Papers Learn v2.4.0 · 2026.12.09 · 교육 운영 정기 업데이트',
  '신규 기능·콘텐츠':
    '분수 시각화 영상 4편, 단원 진단 퀴즈 12문항, 오답 해설 바로가기를 추가했습니다.',
  변경: '모바일 강좌 목록의 필터 위치를 개선하고 영상 자막 대비를 높였습니다. 이어보기는 마지막 저장 위치에서 재생됩니다.',
  '알려진 문제':
    '일부 구형 태블릿에서 긴 수식의 가로 스크롤 안내가 표시되지 않습니다. 12월 11일 패치 예정입니다.',
  '영향받는 학습자':
    '초등 수학 강좌 수강자 전체 · 기존 학습 진도와 응시 기록은 유지됩니다.',
  목적: '비율 단원의 첫 오답 이후 학습 이탈이 늘어나는 원인을 파악하고 보충 콘텐츠의 우선순위를 정합니다.',
  '대상 기간·학습자 익명 ID':
    '예시 기간 2026.11.01–11.30 · 가상 익명 ID demo-001~demo-120 · 실명과 연락처는 분석에서 제외합니다.',
  '필요 지표':
    '단원별 완료율, 첫 응시 정답률, 오답 후 재응시율, 영상 재시청 구간을 비교합니다.',
  '사용할 CSV':
    'demo_learning_events_202611.csv · 가상 3,600행 · 익명 ID / 강좌 / 이벤트 / 시각 / 점수',
  기한: '2026.12.11 17:00 · 서비스팀 이서준에게 분석 요약 및 집계표 전달',
  '개요(대상 학습자·목표)':
    '초등 5~6학년이 분수와 비율을 생활 속 상황에 적용하도록 돕습니다. 학습 후 비율 문항 10개 중 8개 이상 해결하는 것이 예시 목표입니다.',
  '커리큘럼(영상·퀴즈 구성)':
    '1주차 분수의 크기(영상 4편/12문항) → 2주차 비율 이해(4편/12문항) → 3주차 생활 속 활용(4편/12문항)',
  '성과 지표':
    '예시 운영 목표: 완료율 80% 이상, 퀴즈 평균 85점 이상. 첫 주 이탈 사유와 학습자 의견을 함께 검토합니다.',
  일정: '12.09 초안 작성 → 12.11 검수 → 12.14 공개 → 12.18 첫 성과 점검',
  리스크:
    '수식이 많은 영상은 작은 화면에서 가독성이 낮아질 수 있습니다. 태블릿과 모바일에서 확대·자막 동작을 사전 검수합니다.',
  개선안:
    '정답률이 낮은 비율 단원에 단계별 풀이와 실생활 예시를 추가합니다. 두 주간 같은 난이도의 퀴즈로 효과를 확인합니다.',
  '영상 품질': '영상 12편의 음량·해상도·재생 위치 정상 확인',
  '자막·오탈자': '용어 통일 및 자막 7곳 교정 완료',
  '퀴즈 정답·해설': '36문항의 정답과 풀이를 교차 확인',
  접근성: '키보드 조작과 자막 대비 확인',
  '검수자 확인': '김민서 · 최종 공개 전 확인 예정',
  '접수 일시': '2026.12.08 14:20 · 학습 도움말 채널',
  '학습자 익명 ID': 'demo-042 (가상 학습자)',
  증상: '모바일에서 비율 단원 영상이 처음부터 다시 시작돼요.',
  '수집 항목':
    '가상 점검 예시: 학습자 익명 ID, 수강 강좌, 진도율, 퀴즈 점수 · 업무 목적에 필요한 항목인지 확인합니다.',
  '동의 상태':
    '예시 120건 중 동의 114건, 미동의 6건. 미동의 대상은 학부모 보고서 전송에서 제외합니다.',
  '전송 이력 확인':
    '가상 점검에서 중복 발송 0건, 수신 실패 2건을 확인했습니다. 실제 발송 전 동의 상태를 다시 조회합니다.',
  '보관·파기 기한':
    '승인된 개인정보 정책과 원본 데이터의 보관 기한을 확인해 기록합니다. 이 예시는 보관 기간을 정하지 않습니다.',
  점검자: '김민서 · 2026.12.09 · 정책 담당 검토 대기',
  '평가 목적':
    '학습 도우미 후보 모델의 교과 정확도, 설명 품질, 부적절 요청 거절과 응답 성능을 같은 조건에서 비교합니다.',
  '평가용 CSV 설명':
    'demo_subject_questions.csv · 수학·과학·영어·국어·사회·역사 각 20문항, 부적절 요청 30문항. 원문과 복합 문항을 쌍으로 구성한 가상 데이터입니다.',
  '평가지표·선정 기준(미정)':
    '기본 정확도, 복합 하락폭, 설명 품질, 부적절 요청 거절률, 첫 글자 p95, 포화 응답 p95를 비교합니다. 합격 기준과 가중치는 AI 담당 협의 후 확정합니다.',
};
