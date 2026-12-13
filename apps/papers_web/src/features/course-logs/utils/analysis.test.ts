import { describe, expect, it } from 'vitest';
import type { CourseLog, Review } from '../types';
import {
  aspectSummary,
  buildInsights,
  comparisonBase,
  completionRate,
  confidence,
  detectSignals,
  funnel,
  keywords,
  quizStats,
  segmentRanges,
  timeLabel,
} from './analysis';

const review = (
  id: string,
  rating: Review['rating'],
  text: string,
  mentions: Review['mentions'],
  completed = true,
): Review => ({ id, rating, text, completed, date: '2026-12-01', mentions });

function course(overrides: Partial<CourseLog> = {}): CourseLog {
  return {
    id: 'c1',
    title: '정수와 유리수',
    category: '수학',
    level: '초급',
    instructor: '박도윤 선생님',
    started: 200,
    completed: 80,
    lessons: [
      {
        id: 'v1',
        kind: 'video',
        short: '1강',
        title: '정수',
        started: 190,
        finished: 170,
        seconds: 120,
      },
      {
        id: 'v2',
        kind: 'video',
        short: '2강',
        title: '덧셈',
        started: 160,
        finished: 100,
        seconds: 150,
      },
    ],
    videos: [
      {
        lessonId: 'v2',
        bins: [
          { viewers: 160, leaves: 2, rewinds: 4 },
          { viewers: 158, leaves: 2, rewinds: 4 },
          { viewers: 156, leaves: 30, rewinds: 40 },
          { viewers: 126, leaves: 22, rewinds: 30 },
          { viewers: 106, leaves: 2, rewinds: 3 },
        ],
      },
    ],
    quizCourse: {
      id: 'c1-quiz',
      title: '정수와 유리수 확인 문제',
      quizzes: [
        {
          id: 'q1',
          kind: 'quiz',
          short: '퀴즈 1',
          title: '확인',
          started: 98,
          finished: 95,
        },
      ],
    },
    quiz: [
      {
        quizId: 'q1',
        quizShort: '퀴즈 1',
        no: 3,
        prompt: '(-2)×(-3)은?',
        choices: ['-6', '6', '-5', '5', '0'],
        answer: 1,
        picks: [50, 25, 10, 5, 5],
        concept: { lessonId: 'v2', at: 60, label: '음수 곱셈' },
      },
      {
        quizId: 'q1',
        quizShort: '퀴즈 1',
        no: 1,
        prompt: '쉬운 문제',
        choices: ['a', 'b', 'c', 'd', 'e'],
        answer: 0,
        picks: [90, 2, 2, 1, 0],
        concept: { lessonId: 'v1', at: 30, label: '정수' },
      },
    ],
    reviews: [
      review(
        'r1',
        2,
        '설명이 너무 빨라요. 따라가기 힘들어요.',
        [
          {
            aspect: 'pace',
            polarity: 'negative',
            keyword: '빨라요',
            lessonId: 'v2',
          },
        ],
        false,
      ),
      review(
        'r2',
        2,
        '2강이 빨라요.',
        [
          {
            aspect: 'pace',
            polarity: 'negative',
            keyword: '빨라요',
            lessonId: 'v2',
          },
        ],
        false,
      ),
      review(
        'r3',
        3,
        '속도가 빨라요. 예제는 좋아요.',
        [
          {
            aspect: 'pace',
            polarity: 'negative',
            keyword: '빨라요',
            lessonId: 'v2',
          },
          { aspect: 'example', polarity: 'positive', keyword: '예제' },
        ],
        false,
      ),
      review('r4', 3, '중간부터 빨라요.', [
        {
          aspect: 'pace',
          polarity: 'negative',
          keyword: '빨라요',
          lessonId: 'v2',
        },
      ]),
      review('r5', 2, '너무 빨라요.', [
        {
          aspect: 'pace',
          polarity: 'negative',
          keyword: '빨라요',
          lessonId: 'v2',
        },
      ]),
      review('r6', 5, '차근차근 설명해 줘요.', [
        { aspect: 'pace', polarity: 'positive', keyword: '차근차근' },
      ]),
      review('r7', 5, '예제가 많아서 좋아요.', [
        { aspect: 'example', polarity: 'positive', keyword: '예제' },
      ]),
    ],
    improvements: [],
    ...overrides,
  };
}

describe('completionRate / comparisonBase', () => {
  it('완강 수를 수강 시작 수로 나눈 백분율을 반올림한다', () => {
    expect(completionRate(course())).toBe(40);
    expect(completionRate(course({ started: 0, completed: 0 }))).toBe(0);
  });

  it('같은 분류 과목이 둘 이상이면 분류 평균, 아니면 전체 평균과 비교한다', () => {
    const a = course();
    const b = course({ id: 'c2', completed: 160 });
    const c = course({ id: 'c3', category: '영어', completed: 120 });
    expect(comparisonBase(a, [a, b, c])).toEqual({
      label: '수학 평균',
      value: 60,
    });
    expect(comparisonBase(c, [a, b, c])).toEqual({
      label: '전체 평균',
      value: 60,
    });
  });
});

describe('funnel', () => {
  it('수강 시작부터 영상 수업을 거쳐 완강까지 단계를 만들고 앞 단계 대비 이탈률을 낸다', () => {
    const stages = funnel(course());
    expect(stages.map((s) => s.label)).toEqual([
      '수강 시작',
      '1강 시작',
      '1강 90% 시청',
      '2강 시작',
      '2강 90% 시청',
      '완강',
    ]);
    expect(stages[4]).toMatchObject({
      count: 100,
      share: 50,
      drop: 38,
      lessonId: 'v2',
    });
    expect(stages[0].drop).toBe(0);
  });
});

describe('segmentRanges', () => {
  it('평균의 2배 이상인 연속 구간을 하나로 묶는다', () => {
    const [range] = segmentRanges(course().videos[0].bins, 'leaves');
    expect(range).toMatchObject({ from: 60, to: 120 });
    expect(range.rate).toBe(19);
    expect(range.ratio).toBeGreaterThanOrEqual(2);
    expect(segmentRanges(course().videos[0].bins, 'rewinds')).toHaveLength(1);
  });

  it('고르게 떠나면 신호가 없다', () => {
    const flat = Array.from({ length: 6 }, () => ({
      viewers: 100,
      leaves: 3,
      rewinds: 3,
    }));
    expect(segmentRanges(flat, 'leaves')).toEqual([]);
  });
});

describe('quizStats', () => {
  it('정답률과 가장 많이 고른 오답의 쏠림을 계산한다', () => {
    const [hard, easy] = quizStats(course().quiz);
    expect(hard).toMatchObject({ correct: 26, topWrong: 0, topWrongShare: 71 });
    expect(easy.correct).toBe(95);
  });
});

describe('aspectSummary / keywords', () => {
  it('항목별 긍·부정 수, 만족도, 별점 영향을 낸다', () => {
    const pace = aspectSummary(course().reviews).find(
      (a) => a.aspect === 'pace',
    )!;
    expect(pace).toMatchObject({
      positive: 1,
      negative: 5,
      satisfaction: 17,
      sparse: false,
    });
    expect(pace.impact).toBe(2.6);
    const example = aspectSummary(course().reviews).find(
      (a) => a.aspect === 'example',
    )!;
    expect(example.sparse).toBe(true);
  });

  it('극성별 상위 키워드 3개와 근거 문장을 고른다', () => {
    const [top] = keywords(course().reviews, 'negative');
    expect(top).toMatchObject({ keyword: '빨라요', count: 5, aspect: 'pace' });
    expect(top.evidence).toBe('설명이 너무 빨라요.');
    expect(
      keywords(course().reviews, 'positive').map((k) => k.keyword),
    ).toEqual(['예제', '차근차근']);
  });
});

describe('confidence', () => {
  it('수강생 100명 이상과 근거 종류 2개 이상을 모두 만족하면 높음', () => {
    expect(confidence(200, 2)).toBe('높음');
    expect(confidence(80, 3)).toBe('중간');
    expect(confidence(200, 1)).toBe('중간');
    expect(confidence(80, 1)).toBe('낮음');
  });
});

describe('detectSignals / buildInsights', () => {
  const a = course();
  const all = [a, course({ id: 'c2', completed: 180 })];

  it('기준값을 넘는 신호를 모두 찾는다', () => {
    const kinds = detectSignals(a, all).map((s) => s.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'completion',
        'stage',
        'segment',
        'rewind',
        'item',
        'misconception',
        'aspect',
        'dropout',
      ]),
    );
  });

  it('같은 수업을 가리키는 신호를 하나의 인사이트로 묶는다', () => {
    const [top, ...rest] = buildInsights(a, all);
    expect(top.lessonId).toBe('v2');
    expect(top.title).toBe('2강 1:00~2:00 구간 설명을 따라가기 어려워해요');
    expect(top.symptom).toBe('완강률 40% · 수학 평균보다 25%p 낮음');
    expect(top.evidence.map((e) => e.target)).toEqual(
      expect.arrayContaining(['flow', 'quiz', 'reviews']),
    );
    expect(top.evidence.find((e) => e.target === 'reviews')?.quote).toBe(
      '설명이 너무 빨라요.',
    );
    expect(top.suggestions[0]).toContain('2강 1:00~2:00');
    expect(top.confidence).toBe('높음');
    expect(rest.every((i) => i.lessonId !== 'v2')).toBe(true);
  });

  it('신호가 없으면 인사이트도 없다', () => {
    const calm = course({
      completed: 180,
      lessons: course().lessons.map((l) => ({
        ...l,
        started: 195,
        finished: 190,
      })),
      videos: [],
      quiz: [],
      reviews: [],
    });
    expect(buildInsights(calm, [calm])).toEqual([]);
  });
});

describe('timeLabel', () => {
  it('초를 m:ss로 쓴다', () => {
    expect(timeLabel(390)).toBe('6:30');
    expect(timeLabel(5)).toBe('0:05');
  });
});
