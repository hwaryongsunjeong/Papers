import { afterEach, it, expect, vi } from 'vitest';
import { submitQuiz, getContent } from './learning';
afterEach(() => vi.unstubAllGlobals());
it('submits answer selections with the same id and surfaces failure without fabricating a grade', async () => {
  const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 503 });
  vi.stubGlobal('fetch', fetcher);
  const input = {
    log_id: '8598e546-c481-4b2c-b4f6-251c8e087c24',
    event_time: '2026-12-16T00:00:00.000Z',
    user_id: 'learner01',
    content_id: 'quiz1',
    device_os: 'Other' as const,
    answers: [{ question_id: 'q1', choice_index: 0 }],
  };
  await expect(submitQuiz(input)).rejects.toThrow();
  await expect(submitQuiz(input)).rejects.toThrow();
  expect(fetcher.mock.calls[0][1].body).toBe(fetcher.mock.calls[1][1].body);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).not.toHaveProperty('score');
});
it('does not present failed content requests as an empty quiz', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
  await expect(
    getContent('quiz1', new AbortController().signal),
  ).rejects.toThrow();
});
