export const sampleSpaces = [
  {
    name: '테트리스RPG',
    color: 'var(--pb-text-secondary)',
    role: '임원',
    members: 8,
  },
  {
    name: '블록퍼즐 모바일',
    color: 'var(--pb-avatar-jeong)',
    role: '임원',
    members: 12,
  },
  {
    name: '몬스터 디펜스',
    color: 'var(--pb-avatar-kim)',
    role: '팀장',
    members: 5,
  },
];
export const documents = [
  [
    '11월 4주차 주간 보고',
    '주간 보고 #48',
    0,
    '주간 보고',
    'weekly',
    '작성 중',
    'draft',
    '이',
  ],
  [
    '블록 이벤트 밸런스 개선안',
    '',
    1,
    '개선 보고',
    'improvement',
    '검토대기',
    'review',
    '정',
  ],
  [
    '겨울 업데이트 성과 보고',
    '',
    0,
    '성과 보고',
    'performance',
    '작성 중',
    'draft',
    '정',
  ],
  [
    '로딩 시간 최적화 개선 보고',
    '',
    0,
    '개선 보고',
    'improvement',
    '검토대기',
    'review',
    '안',
  ],
  [
    '몬스터 디펜스 주간 회의록',
    '',
    2,
    '회의록',
    'minutes',
    '검토대기',
    'review',
    '김',
  ],
  [
    '블록퍼즐 유저 반응 · 11월 4주',
    '자동 생성',
    1,
    '유저 반응 모니터링',
    'reaction',
    '확정',
    'approved',
    '이',
  ],
  [
    '서버 점검 공지 개선 보고',
    '',
    0,
    '개선 보고',
    'improvement',
    '반려',
    'rejected',
    '김',
  ],
] as const;
export const reactions = [
  { score: 82, reviews: '1,284', change: -4, values: [78, 71, 38, 31] },
  { score: 76, reviews: '842', change: 2, values: [74, 68, 46, 35] },
];
export const reports = [
  '테트리스RPG 유저 반응 · 11월 4주',
  '블록퍼즐 유저 반응 · 11월 4주',
  '11월 3주차 주간 보고',
];
export const sampleIds = ['demo', 'block-puzzle', 'prototype'];
export function sampleName(id: string) {
  return sampleSpaces[sampleIds.indexOf(id)]?.name ?? '내 스페이스';
}
