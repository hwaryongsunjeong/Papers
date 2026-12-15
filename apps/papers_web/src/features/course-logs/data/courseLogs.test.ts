import { describe, expect, it } from 'vitest';
import { buildInsights, funnel, quizStats } from '../utils/analysis';
import { courseLogs } from './courseLogs';

describe('강좌 로그 더미 데이터', () => {
  it.each(courseLogs)(
    '$id: 섹션 2개, 섹션마다 영상 2개 뒤 마지막에 퀴즈 1개가 있다',
    (course) => {
      expect(course.sections).toHaveLength(2);
      const kind = (id: string) =>
        course.lessons.find((l) => l.id === id)?.kind;
      for (const section of course.sections)
        expect(section.lessonIds.map(kind)).toEqual(['video', 'video', 'quiz']);
      expect(course.lessons.map((l) => l.id)).toEqual(
        course.sections.flatMap((s) => s.lessonIds),
      );
    },
  );

  it.each(courseLogs)(
    '$id: 퀴즈 문항의 개념 구간은 같은 섹션의 영상이다',
    (course) => {
      for (const item of course.quiz) {
        const section = course.sections.find((s) =>
          s.lessonIds.includes(item.quizId),
        );
        expect(section).toBeDefined();
        expect(section!.lessonIds).toContain(item.concept.lessonId);
        const video = course.lessons.find(
          (l) => l.id === item.concept.lessonId,
        );
        expect(video?.kind).toBe('video');
        expect(item.concept.at).toBeLessThan(video!.seconds!);
      }
    },
  );

  it.each(courseLogs)('$id: 영상마다 시청 기록이 있다', (course) => {
    const videos = course.lessons.filter((l) => l.kind === 'video');
    expect(course.videos.map((v) => v.lessonId)).toEqual(
      videos.map((v) => v.id),
    );
  });

  it.each(courseLogs)('$id: 후기가 가리키는 수업은 강좌에 있다', (course) => {
    const ids = course.lessons.map((l) => l.id);
    for (const review of course.reviews)
      for (const m of review.mentions)
        if (m.lessonId) expect(ids).toContain(m.lessonId);
  });

  it('미니 LMS와 같은 강좌 6개를 쓴다', () => {
    expect(courseLogs.map((c) => c.id)).toEqual([
      'fraction-5',
      'integer-m1',
      'tense-basic',
      'matter-m2',
      'python-first',
      'nonfiction-k',
    ]);
  });

  it.each(courseLogs)(
    '$id: 단계별 학생 수는 앞 단계보다 늘지 않는다',
    (course) => {
      const counts = funnel(course).map((s) => s.count);
      counts
        .slice(1)
        .forEach((n, i) => expect(n).toBeLessThanOrEqual(counts[i]));
    },
  );

  it.each(courseLogs)(
    '$id: 퀴즈 문항 응답 수는 그 퀴즈 제출 수와 같다',
    (course) => {
      for (const item of quizStats(course.quiz)) {
        const quiz = course.lessons.find((l) => l.id === item.quizId)!;
        expect(item.total).toBe(quiz.finished);
      }
    },
  );

  it.each(courseLogs)('$id: 후기 분석 표현은 후기 원문에 있다', (course) => {
    for (const review of course.reviews)
      for (const m of review.mentions) expect(review.text).toContain(m.keyword);
  });

  it('과목마다 의도한 문제가 인사이트로 나온다', () => {
    const top = (id: string) =>
      buildInsights(
        courseLogs.find((c) => c.id === id)!,
        courseLogs,
      )[0];
    expect(top('integer-m1').title).toBe(
      '3강 6:30~8:00 구간 설명을 따라가기 어려워해요',
    );
    expect(top('nonfiction-k').title).toBe(
      '3강 10:00~11:30 구간 영상이 길어 중간에 멈춰요',
    );
    expect(top('matter-m2').title).toBe(
      '1강 2:00~3:30 구간 화질·음질이 불편해요',
    );
    expect(top('python-first').title).toContain("'while True와 break'");
    expect(top('fraction-5').title).toContain("'통분 후 약분'");
    expect(top('tense-basic')).toBeUndefined();
  });
});

describe('강좌 난이도 표기', () => {
  it('미니 LMS와 같이 초급·중급·고급 세 단계만 쓴다', () => {
    for (const log of courseLogs)
      expect(['초급', '중급', '고급']).toContain(log.level);
  });
});
