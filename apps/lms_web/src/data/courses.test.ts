import { describe, expect, it } from 'vitest';
import { lessonsOf } from '@/lib/course';
import { courses } from './courses';
import { enrollments } from './learner';

describe('더미 강좌 데이터', () => {
  it('강좌는 6개이고 영상·퀴즈 강좌로 나뉘지 않는다', () => {
    expect(courses).toHaveLength(6);
    expect(courses.some((c) => c.id.endsWith('-quiz'))).toBe(false);
  });

  it('강좌마다 섹션 2개, 섹션마다 영상 2개 뒤 마지막에 퀴즈 1개가 있다', () => {
    for (const course of courses) {
      expect(course.sections).toHaveLength(2);
      for (const section of course.sections) {
        const kinds = section.lessons.map((l) => l.kind);
        expect(kinds).toEqual(['video', 'video', 'quiz']);
      }
    }
  });

  it('퀴즈는 객관식 5문항(보기 5개)이고 정답 번호는 보기 안에 있다', () => {
    for (const course of courses)
      for (const quiz of lessonsOf(course)) {
        if (quiz.kind !== 'quiz') continue;
        expect(quiz.questions).toHaveLength(5);
        for (const question of quiz.questions) {
          expect(question.choices).toHaveLength(5);
          expect(question.answer).toBeGreaterThanOrEqual(0);
          expect(question.answer).toBeLessThan(question.choices.length);
        }
      }
  });

  it('영상은 길이와 요약이 있다', () => {
    for (const course of courses)
      for (const video of lessonsOf(course)) {
        if (video.kind !== 'video') continue;
        expect(video.seconds).toBeGreaterThan(0);
        expect(video.summary.length).toBeGreaterThan(0);
      }
  });

  it('강좌·섹션·수업 id는 겹치지 않는다', () => {
    const ids = courses.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    const sectionIds = courses.flatMap((c) => c.sections.map((s) => s.id));
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    const lessonIds = courses.flatMap((c) => lessonsOf(c).map((l) => l.id));
    expect(new Set(lessonIds).size).toBe(lessonIds.length);
  });

  it('수강 현황은 실제 강좌와 수업만 가리킨다', () => {
    for (const [courseId, enrollment] of Object.entries(enrollments)) {
      const course = courses.find((c) => c.id === courseId);
      expect(course).toBeDefined();
      const ids = lessonsOf(course!).map((l) => l.id);
      for (const id of [...enrollment.completed, enrollment.last])
        expect(ids).toContain(id);
    }
  });
});

describe('난이도 표기', () => {
  it('초급·중급·고급 세 단계만 쓴다', () => {
    for (const c of courses)
      expect(['초급', '중급', '고급']).toContain(c.level);
  });

  it('Papers 강좌 로그와 같은 강좌는 같은 난이도다', () => {
    const level = Object.fromEntries(courses.map((c) => [c.id, c.level]));
    expect(level['integer-m1']).toBe('중급');
  });
});
