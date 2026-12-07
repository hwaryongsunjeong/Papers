export const exampleRequest =
  '이번 주에 겨울 이벤트 2차 열었는데 참여율이 목표보다 6%p 높았고, 로딩 시간 개선안은 안지호님이 만들어서 지금 팀장님 검토 기다리는 중이야. 결제 오류는 12/1 점검 때 핫픽스 들어가고. 그리고 Steam 추천 비율이 82%로 지난주보다 4%p 떨어졌는데 최적화랑 버그 얘기가 많았어. 이걸로 주간 보고 쓰고 싶어';
export const omokTemplates = [
  {
    id: 'weekly-report',
    name: '주간 보고',
    match: 96,
    reason: '이번 주 성과와 이슈, 다음 계획이 한 문서에 담겨요',
  },
  {
    id: 'performance-report',
    name: '성과 보고',
    match: 74,
    reason: '이벤트 결과와 유저 반응을 지표 중심으로 보여줘요',
  },
  {
    id: 'improvement-report',
    name: '개선 보고',
    match: 61,
    reason: '문제와 원인, 개선안 흐름으로 정리해요',
  },
] as const;
export type OmokTemplate = (typeof omokTemplates)[number]['id'];
export type MappedSection = {
  heading: string;
  lines: { text: string; filled: boolean }[];
};
export function mapOmokDraft(id: OmokTemplate, request: string) {
  const template = omokTemplates.find((item) => item.id === id)!;
  let sections: MappedSection[];
  if (request === exampleRequest) {
    const rows =
      id === 'weekly-report'
        ? [
            [
              '1. 이번 주 요약',
              '겨울 이벤트 2차를 예정대로 열었고 참여율이 목표보다 6%p 높았다.',
              '로딩 시간 개선안은 안지호가 작성해 팀장 검토를 기다리고 있다.',
            ],
            [
              '2. 주요 진행 사항',
              '겨울 이벤트 2차 오픈 — 참여율 목표 대비 +6%p',
              '로딩 시간 최적화 개선안 — 검토 대기',
            ],
            [
              '3. 이슈 및 리스크',
              'Steam 추천 비율이 82%로 지난주보다 4%p 떨어졌고, 최적화와 버그에 대한 언급이 많았다.',
            ],
            [
              '4. 다음 주 계획',
              '결제 오류 핫픽스를 12/1 점검 때 반영한다.',
              '핫픽스 반영 뒤 유저 반응을 다시 확인한다.',
            ],
          ]
        : id === 'performance-report'
          ? [
              ['1. 이벤트 성과', '겨울 이벤트 참여율이 목표보다 6%p 높았다.'],
              ['2. 다음 목표', '패치 이후 참여율과 추천 비율을 비교한다.'],
            ]
          : [
              ['1. 문제 상황', '저사양 기기의 로딩이 길어졌다.'],
              [
                '2. 개선안',
                '첫 화면 진입 시간을 줄이고 기기별 결과를 비교한다.',
              ],
            ];
    sections = rows.map(([heading, ...lines]) => ({
      heading,
      lines: lines.map((text) => ({
        text,
        filled: !(
          id === 'weekly-report' &&
          text === '핫픽스 반영 뒤 유저 반응을 다시 확인한다.'
        ),
      })),
    }));
  } else {
    // Until generation is connected, preserve only what the author supplied.
    // Never populate a new request with the design example's names or numbers.
    const headings =
      id === 'weekly-report'
        ? [
            '1. 이번 주 요약',
            '2. 주요 진행 사항',
            '3. 이슈 및 리스크',
            '4. 다음 주 계획',
          ]
        : id === 'performance-report'
          ? ['1. 주요 성과', '2. 다음 목표']
          : ['1. 문제 상황', '2. 개선안'];
    sections = headings.map((heading, index) => ({
      heading,
      lines:
        index === 0
          ? request
              .split('\n')
              .filter(Boolean)
              .map((text) => ({ text, filled: true }))
          : [],
    }));
  }
  return {
    title:
      id === 'weekly-report' && request === exampleRequest
        ? '11월 5주차 주간 보고'
        : template.name,
    sections,
    body: sections
      .map((section) =>
        [section.heading, ...section.lines.map((line) => line.text)].join('\n'),
      )
      .join('\n\n'),
  };
}
