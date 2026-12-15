import { describe, expect, it } from 'vitest';
import type { Course } from '@/data/types';
import {
  courseProgress,
  findLesson,
  formatDuration,
  gradeQuiz,
  lessonHref,
  lessonsOf,
  neighbors,
  questionCount,
  totalDuration,
} from './course';

const course = {
  id: 'c1',
  sections: [
    {
      title: '개념',
      lessons: [
        { kind: 'video', id: 'v1', title: '영상 1', seconds: 600, summary: '' },
        { kind: 'video', id: 'v2', title: '영상 2', seconds: 330, summary: '' },
      ],
    },
    {
      title: '확인 문제',
      lessons: [
        { kind: 'quiz', id: 'q1', title: '퀴즈 1', questions: [] },
        { kind: 'quiz', id: 'q2', title: '퀴즈 2', questions: [] },
      ],
    },
  ],
} as unknown as Course;

describe('강좌 구성', () => {
  it('섹션을 펼쳐 수업 순서대로 돌려준다', () => {
    expect(lessonsOf(course).map((l) => l.id)).toEqual([
      'v1',
      'v2',
      'q1',
      'q2',
    ]);
  });
  it('이전·다음 수업을 찾는다(처음과 끝은 없음)', () => {
    expect(neighbors(course, 'v1')).toMatchObject({
      prev: null,
      next: { id: 'v2' },
    });
    expect(neighbors(course, 'v2')).toMatchObject({
      prev: { id: 'v1' },
      next: { id: 'q1' },
    });
    expect(neighbors(course, 'q2').next).toBeNull();
  });
  it('수업 종류에 맞는 주소를 만든다', () => {
    expect(lessonHref('c1', findLesson(course, 'v1')!)).toBe(
      '/courses/c1/videos/v1',
    );
    expect(lessonHref('c1', findLesson(course, 'q2')!)).toBe(
      '/courses/c1/quizzes/q2',
    );
  });
  it('없는 수업은 찾지 못한다', () => {
    expect(findLesson(course, 'x')).toBeUndefined();
  });
});

describe('진도와 시간', () => {
  it('완료한 수업 비율을 정수 퍼센트로 낸다', () => {
    expect(courseProgress(course, [])).toBe(0);
    expect(courseProgress(course, ['v1'])).toBe(25);
    expect(courseProgress(course, ['v1', 'v2', 'q1'])).toBe(75);
  });
  it('강좌에 없는 수업 id는 진도에 넣지 않는다', () => {
    expect(courseProgress(course, ['v1', 'other'])).toBe(25);
  });
  it('영상 길이를 합치고 읽기 쉬운 문구로 바꾼다', () => {
    expect(totalDuration(course)).toBe(930);
    expect(formatDuration(930)).toBe('15분 30초');
    expect(formatDuration(3900)).toBe('1시간 5분');
    expect(formatDuration(45)).toBe('45초');
  });
});

describe('퀴즈 채점', () => {
  const questions = [0, 1, 2, 3, 4].map((answer, i) => ({
    id: `q${i}`,
    prompt: '',
    choices: ['a', 'b', 'c', 'd', 'e'],
    answer,
    explanation: '',
  }));
  it('점수는 정답 수 ÷ 문항 수 × 100의 정수다', () => {
    expect(gradeQuiz(questions, [0, 1, 2, 3, 4])).toEqual({
      correct: 5,
      total: 5,
      score: 100,
    });
    expect(gradeQuiz(questions, [0, 1, 0, 0, 0])).toEqual({
      correct: 2,
      total: 5,
      score: 40,
    });
  });
  it('고르지 않은 문항은 오답이다', () => {
    expect(gradeQuiz(questions, [0, null, null, null, null]).score).toBe(20);
  });
});

describe('questionCount', () => {
  it('퀴즈 수업의 문항 수를 모두 더한다', () => {
    expect(questionCount(course)).toBe(
      lessonsOf(course).reduce(
        (sum, l) => sum + (l.kind === 'quiz' ? l.questions.length : 0),
        0,
      ),
    );
    expect(questionCount({ ...course, sections: [] })).toBe(0);
  });
});
