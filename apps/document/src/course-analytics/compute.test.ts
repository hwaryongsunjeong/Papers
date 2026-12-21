import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { computeCourses } from './compute.js';
import { courseFixture } from './fixture.js';
import { periods } from '../dashboard/period.js';
const now = new Date('2026-12-16T00:00:00.000Z');
const calc = (f = courseFixture()) =>
  computeCourses(f, periods(now)[0], randomUUID(), now.toISOString());
describe('course metrics', () => {
  it('keeps active snapshots stable and preserves historical metrics after retirement or removal', () => {
    const fixture = courseFixture();
    const generation = randomUUID();
    const run = () =>
      computeCourses(fixture, periods(now)[0], generation, now.toISOString());
    const original = run();
    expect(original[0].course).not.toHaveProperty('lifecycle');
    const track = fixture.references.find(
      (t) => t.kind === 'track' && t.track_id === 't1',
    );
    if (track?.kind !== 'track') throw Error('Missing fixture');
    track.retired_at = now.toISOString();
    expect(run()[0]).toEqual({
      ...original[0],
      course: { ...original[0].course, lifecycle: 'retired' },
    });
    fixture.removedTracks = new Set(['t1', 't2']);
    expect(run()).toEqual([
      {
        ...original[0],
        course: { ...original[0].course, lifecycle: 'removed' },
      },
    ]);
    delete track.retired_at;
    delete fixture.removedTracks;
    expect(JSON.stringify(run())).toBe(JSON.stringify(original));
  });

  it('separates new-start cohort from active users, deduplicates starts and includes repeat quiz attempts', () => {
    const [c, empty] = calc();
    expect(c.course).toMatchObject({
      cohort_learners: 2,
      completed_learners: 1,
      completion_rate: 50,
      active_learners: 3,
      quiz_attempts: 2,
      average_quiz_score: 50,
    });
    expect(c.stages.map((s) => s.remaining_learners)).toEqual([1, 1]);
    expect(c.questions[0]).toMatchObject({
      responses: 2,
      correct_responses: 1,
      correct_rate: 50,
    });
    expect(c.questions[0].choices.map((c) => c.incorrect_responses)).toEqual([
      0, 1,
    ]);
    expect(empty.course.completion_rate).toBeNull();
    expect(empty.course.average_rating).toBeNull();
  });
  it('uses last heartbeat only for unfinished users and excludes completed viewers from exits', () => {
    const [c] = calc();
    expect(c.videos[0]).toMatchObject({
      viewers: 3,
      unfinished_viewers: 2,
      located_unfinished_viewers: 2,
    });
    expect(c.videos[0].buckets[1]).toMatchObject({
      observed_viewers: 3,
      unfinished_learners: 2,
      backward_seeks: 1,
      unfinished_rate: 66.67,
    });
    expect(c.coverage.missing_details).toBe(1);
  });
  it('does not substitute an earlier heartbeat when the last detail is missing; late detail is recomputed', () => {
    const f = courseFixture();
    const log = {
      ...f.logs.find(
        (l) => l.user_id === 'u2' && l.event_name === 'video_heartbeat',
      )!,
      log_id: randomUUID(),
      event_time: '2026-12-11T00:00:00.000Z',
    };
    f.logs.push(log);
    expect(calc(f)[0].videos[0].located_unfinished_viewers).toBe(1);
    f.details.push({
      log_id: log.log_id,
      playback: {
        position_sec: 120,
        prev_position_sec: null,
        playback_rate: 1,
      },
      answers: null,
    });
    expect(calc(f)[0].videos[0].buckets[3].unfinished_learners).toBe(1);
  });
  it('deduplicates repeated aspect mentions per review and explicitly reports latest review updates', () => {
    const c = calc()[0];
    expect(c.reviews.aspects).toEqual([
      { aspect_key: 'pace', positive_reviews: 1, negative_reviews: 0 },
    ]);
    expect(c.reviews.analysis.completed).toBe(1);
    expect(c.coverage.reviews_updated_after_cutoff).toBe(1);
  });
  it('does not invent pending sentiment, and exposes invalid playback coverage', () => {
    const f = courseFixture();
    f.reviews[0].analysis = {
      status: 'pending',
      sentiment: null,
      sentiment_score: null,
      model_name: null,
      model_version: null,
      analyzed_at: null,
    };
    f.reviews[0].mentions = [];
    f.details[0].playback!.position_sec = 999;
    const c = calc(f)[0];
    expect(c.reviews.aspects).toEqual([]);
    expect(c.reviews.analysis.pending).toBe(1);
    expect(c.coverage.invalid_details).toBe(1);
  });
  it('rejects missing references and preserves already observed completion', () => {
    const f = courseFixture();
    f.references = f.references.filter((r) => r.kind !== 'section');
    expect(() => calc(f)).toThrow('REFERENCE');
    const g = courseFixture();
    g.completions.push({
      track_id: 't1',
      user_id: 'u2',
      completed_at: '2026-12-11T00:00:00.000Z',
    });
    expect(calc(g)[0].course.completed_learners).toBe(2);
  });
  it('returns zero counts but null ratios for a genuinely empty course', () => {
    const c = calc()[1];
    expect(c.course.cohort_learners).toBe(0);
    expect(c.course.average_quiz_score).toBeNull();
    expect(JSON.stringify(c)).not.toMatch(
      /guardian_email|test@example|user_id|검증 학습자/,
    );
  });
});

it('uses a weighted same-category/difficulty benchmark, not an average of rates', () => {
  const f = courseFixture();
  f.logs.push({
    ...f.logs.find(
      (l) => l.user_id === 'old' && l.event_name === 'course_start',
    )!,
    log_id: randomUUID(),
    track_id: 't2',
    content_id: 't2',
    event_time: '2026-12-10T00:00:00.000Z',
  });
  const [a, b] = calc(f);
  expect(a.category_benchmark).toEqual({
    cohort_learners: 3,
    completed_learners: 1,
    completion_rate: 33.33,
  });
  expect(b.course.completion_rate).toBe(0);
});
it('uses a half-open KST range and refuses missing question references', () => {
  const f = courseFixture();
  f.logs.push({
    ...f.logs.find((l) => l.event_name === 'quiz_submit')!,
    log_id: randomUUID(),
    event_time: periods(now)[0].to,
  });
  expect(calc(f)[0].course.quiz_attempts).toBe(2);
  f.references = f.references.filter((r) => r.kind !== 'question');
  expect(() => calc(f)).toThrow('COURSE_QUESTION_REFERENCE_INCOMPLETE');
});
