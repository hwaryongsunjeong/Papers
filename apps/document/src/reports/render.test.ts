import { expect, it } from 'vitest';
import type { LearningDashboardResponse } from '@papers/schemas';
import { reportData, renderReport } from './render.js';
const snapshot: LearningDashboardResponse = {
  period: {
    kind: 'd7',
    from: '2026-12-08T15:00:00.000Z',
    to: '2026-12-15T15:00:00.000Z',
  },
  refreshed_at: '2026-12-16T00:00:00.000Z',
  last_event_at: '2026-12-10T00:00:00.000Z',
  totals: { logs: 3, learners: 1, video_views: 1, quiz_attempts: 2 },
  learners: [
    {
      user_id: 'u1',
      name: '하나',
      consent_granted: false,
      events: 3,
      video_views: 1,
      quiz_attempts: 2,
      average_score: 80,
      progress: [
        { track_id: 't1', title: '수학', progress: 90, completed: true },
      ],
    },
  ],
  tracks: [],
};
it('renders fixed reports from trusted snapshots, without consent or raw metadata', () => {
  for (const kind of ['lms_summary', 'lms_parent'] as const) {
    const report = reportData(snapshot, kind, [], snapshot.refreshed_at);
    const rendered = renderReport(report);
    expect(rendered.title).toContain('2026.12.16');
    expect(rendered.body.length).toBeGreaterThan(2);
    expect(JSON.stringify(report)).not.toMatch(
      /consent|guardian_email|device_os|log_id/,
    );
  }
});
it('keeps missing score distinct from zero and requires one parent learner', () => {
  const copy = structuredClone(snapshot);
  copy.learners[0].average_score = null;
  expect(
    JSON.stringify(reportData(copy, 'lms_parent', [], copy.refreshed_at)),
  ).toContain('기록된 퀴즈 점수가 없습니다');
  copy.learners[0].average_score = 0;
  expect(
    JSON.stringify(reportData(copy, 'lms_parent', [], copy.refreshed_at)),
  ).toContain('평균 점수는 0점');
  copy.learners = [];
  expect(() => reportData(copy, 'lms_parent', [], copy.refreshed_at)).toThrow();
});

it('keeps long learner names in the report while fitting the document title', () => {
  const copy = structuredClone(snapshot);
  copy.learners[0].name = '가'.repeat(100);
  const report = reportData(copy, 'lms_parent', [], copy.refreshed_at);
  expect(renderReport(report).title.length).toBeLessThanOrEqual(120);
  expect(JSON.stringify(report)).toContain('가'.repeat(100));
});
