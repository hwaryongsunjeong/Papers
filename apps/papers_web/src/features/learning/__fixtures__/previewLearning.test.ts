import { describe, expect, it } from 'vitest';
import {
  learnerDetailsSchema,
  learningDashboardSchema,
  learningMetrics,
} from '../schemas/learning';
import { generateFakeLearningLogs } from './fakeLearningLogs';
import { previewLearning, previewLogRows } from './previewLearning';

const metric = (name: (typeof learningMetrics)[number]) =>
  4 + learningMetrics.indexOf(name);

describe('학습 로그 프리뷰 데이터', () => {
  it('시드가 같으면 같은 가짜 로그를 만든다', () => {
    expect(generateFakeLearningLogs(7).logs).toEqual(
      generateFakeLearningLogs(7).logs,
    );
  });

  it('가짜 학습자 ID만 쓴다', () => {
    const { raw } = previewLearning();
    expect(raw.users.every((u) => /^learner\d{3}$/.test(u.user_id))).toBe(true);
  });

  it('응답 스키마를 통과한다', () => {
    const { dashboard, details } = previewLearning();
    expect(learningDashboardSchema.safeParse(dashboard).success).toBe(true);
    expect(learnerDetailsSchema.safeParse(details).success).toBe(true);
  });

  it('집계 칸의 이벤트 합이 로그 수와 같다', () => {
    const { raw, dashboard } = previewLearning();
    const events = dashboard.overview.cells.reduce(
      (sum, cell) => sum + cell[metric('events')],
      0,
    );
    expect(events).toBe(raw.logs.length);
    expect(dashboard.overview.meta.totalLogs).toBe(raw.logs.length);
  });

  it('학습자 요약과 상세가 같은 학습자를 가리킨다', () => {
    const { dashboard, details } = previewLearning();
    for (const learner of dashboard.learners) {
      const detail = details.learners[learner.id];
      expect(detail).toBeDefined();
      expect(detail.contents.length).toBe(learner.started);
      expect(detail.weekEvents.reduce((s, v) => s + v, 0)).toBe(learner.events);
    }
  });

  it('주차는 9주이고 마지막 주는 3일이다', () => {
    const { weeks } = previewLearning().dashboard.overview;
    expect(weeks).toHaveLength(9);
    expect(weeks.at(-1)).toEqual({ start: '2025-02-26', end: '2025-02-28' });
  });

  it('CSV 행은 기간·기기·학습자 필터를 따른다', () => {
    const rows = previewLogRows({
      startDate: '2025-01-08',
      endDate: '2025-01-14',
      device: 'iOS',
      learner: null,
      track: null,
      level: null,
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every(
        (r) =>
          r.device_os === 'iOS' &&
          r.event_time >= '2025-01-08' &&
          r.event_time < '2025-01-15',
      ),
    ).toBe(true);
  });

  it('CSV 행은 강의·난이도 필터를 따른다', () => {
    const { raw } = previewLearning();
    const target = raw.contents[0];
    const range = {
      startDate: '2025-01-01',
      endDate: '2025-02-28',
      device: null,
      learner: null,
    };
    const all = previewLogRows({ ...range, track: null, level: null });
    const rows = previewLogRows({
      ...range,
      track: target.track_name,
      level: target.difficulty,
    });
    const matches = new Set(
      raw.contents
        .filter(
          (c) =>
            c.track_name === target.track_name &&
            c.difficulty === target.difficulty,
        )
        .map((c) => c.content_id),
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThan(all.length);
    expect(rows.every((r) => matches.has(r.content_id))).toBe(true);
    expect(rows).toEqual(all.filter((r) => matches.has(r.content_id)));
  });
});
