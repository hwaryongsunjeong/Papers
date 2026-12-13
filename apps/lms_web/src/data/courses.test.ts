import { describe, expect, it } from 'vitest';
import { lessonsOf } from '@/lib/course';
import { courses, findCourse } from './courses';
import { enrollments } from './learner';

const videoCourses = courses.filter((c) => c.kind === 'video');
const quizCourses = courses.filter((c) => c.kind === 'quiz');

describe('더미 강좌 데이터', () => {
  it('영상 강좌 6개와 퀴즈 강좌 6개로 나뉜다', () => {
    expect(videoCourses).toHaveLength(6);
    expect(quizCourses).toHaveLength(6);
  });

  it('영상 강좌는 영상 2개만, 퀴즈 강좌는 퀴즈 2개(객관식 5문항씩)만 가진다', () => {
    for (const course of videoCourses) {
      const lessons = lessonsOf(course);
      expect(lessons).toHaveLength(2);
      expect(lessons.every((l) => l.kind === 'video')).toBe(true);
    }
    for (const course of quizCourses) {
      const lessons = lessonsOf(course);
      expect(lessons).toHaveLength(2);
      for (const quiz of lessons) {
        if (quiz.kind !== 'quiz') throw new Error(`${quiz.id}는 퀴즈가 아니다`);
        expect(quiz.questions).toHaveLength(5);
        for (const question of quiz.questions) {
          expect(question.choices).toHaveLength(5);
          expect(question.answer).toBeGreaterThanOrEqual(0);
          expect(question.answer).toBeLessThan(question.choices.length);
        }
      }
    }
  });

  it('영상 강좌와 퀴즈 강좌는 서로를 짝으로 가리킨다', () => {
    for (const course of courses) {
      const pair = findCourse(course.related);
      expect(pair).toBeDefined();
      expect(pair!.kind).not.toBe(course.kind);
      expect(pair!.related).toBe(course.id);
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
