// 이전 시연 자료의 참조 fixture. 현재 화면은 학습자/수강 현황 API를 사용한다.
export const learner = {
  id: 'learner01',
  name: '학습자 1',
  grade: '중학 1학년',
};

/** 수강 중인 강좌: 완료한 수업 id와 마지막으로 본 수업 */
export const enrollments: Record<
  string,
  { completed: string[]; last: string; enrolledAt: string }
> = {
  'integer-m1': {
    completed: ['integer-m1-v1', 'integer-m1-v2', 'integer-m1-q1'],
    last: 'integer-m1-v3',
    enrolledAt: '2026-11-20',
  },
  'python-first': {
    completed: ['python-first-v1'],
    last: 'python-first-v2',
    enrolledAt: '2026-12-01',
  },
  'tense-basic': {
    completed: [],
    last: 'tense-basic-v1',
    enrolledAt: '2026-12-09',
  },
};
