import { describe, expect, it } from 'vitest';
import { lessonsOf } from '@/lib/course';
import { courses } from './courses';
import { enrollments } from './learner';

describe('더미 강좌 데이터', () => {
  it('강좌마다 영상 2개·퀴즈 2개, 퀴즈마다 객관식 5문항이다', () => {
    for (const course of courses) {
      const lessons = lessonsOf(course);
      expect(lessons.filter((l) => l.kind === 'video')).toHaveLength(2);
      const quizzes = lessons.filter((l) => l.kind === 'quiz');
      expect(quizzes).toHaveLength(2);
      for (const quiz of quizzes)
        for (const question of quiz.questions) {
          expect(question.choices).toHaveLength(5);
          expect(question.answer).toBeGreaterThanOrEqual(0);
          expect(question.answer).toBeLessThan(question.choices.length);
        }
      expect(quizzes.every((quiz) => quiz.questions.length === 5)).toBe(true);
    }
  });
  it('강좌 id와 수업 id는 겹치지 않는다', () => {
    const ids = courses.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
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
