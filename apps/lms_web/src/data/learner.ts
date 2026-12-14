// 로그인되어 있다고 가정한 가상 학습자와 수강 현황(LMS API README의 learner01 시드 이름을 따른다).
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
    completed: ['integer-m1-v1', 'integer-m1-v2'],
    last: 'integer-m1-v2',
    enrolledAt: '2026-11-20',
  },
  'integer-m1-quiz': {
    completed: ['integer-m1-q1'],
    last: 'integer-m1-q2',
    enrolledAt: '2026-11-27',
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
