import { describe, expect, it } from 'vitest';
import {
  lmsContentSummarySchema,
  lmsIdSchema,
  lmsTrackQuerySchema,
} from './catalog';
describe('LMS catalog contract', () => {
  it('accepts filters and trims search without coercing duplicate arrays', () => {
    expect(
      lmsTrackQuerySchema.parse({ q: ' 분수 ', difficulty: 'basic' }).q,
    ).toBe('분수');
    for (const input of [
      { q: ['x', 'y'] },
      { difficulty: '초급' },
      { q: 'a'.repeat(201) },
      { sort: 'unknown' },
    ])
      expect(lmsTrackQuerySchema.safeParse(input).success).toBe(false);
  });
  it('rejects unsafe path identifiers', () => {
    for (const id of ['', '../x', 'x/y', 'x'.repeat(21)])
      expect(lmsIdSchema.safeParse(id).success).toBe(false);
  });
  it('never returns quiz answers or questions in curriculum metadata', () => {
    expect(
      lmsContentSummarySchema.parse({
        content_id: 'q1',
        content_type: 'quiz',
        title: '확인',
        position: 1,
        question_count: 5,
        questions: [{ answer: 1 }],
        explanation: 'secret',
      }),
    ).toEqual({
      content_id: 'q1',
      content_type: 'quiz',
      title: '확인',
      position: 1,
      question_count: 5,
    });
  });
  it('rejects impossible content values', () => {
    expect(
      lmsContentSummarySchema.safeParse({
        content_id: 'v1',
        content_type: 'video',
        title: '영상',
        position: 1,
        duration_sec: 0,
        summary: null,
      }).success,
    ).toBe(false);
  });
});
