import { describe, expect, it } from 'vitest';
import { periods, kstCutoff } from './period.js';
import { progressOf } from './aggregate.js';
import { requireLearningAccess } from './query.js';
describe('learning metric definitions', () => {
  it('uses KST midnight and half-open trailing periods', () => {
    const before = periods(new Date('2026-12-15T14:59:59Z'));
    const after = periods(new Date('2026-12-15T15:00:00Z'));
    expect(before[0].to).toBe('2026-12-14T15:00:00.000Z');
    expect(after[0]).toEqual({
      kind: 'd7',
      from: '2026-12-08T15:00:00.000Z',
      to: '2026-12-15T15:00:00.000Z',
    });
    expect(kstCutoff(new Date('2026-12-16T00:00:00Z')).toISOString()).toBe(
      after[0].to,
    );
  });
  it('does not invent term dates and clamps configured term to yesterday', () => {
    const now = new Date('2026-12-16T00:00:00Z');
    expect(periods(now)).toHaveLength(2);
    expect(periods(now, '2026-12-01', '2027-01-01')[2]).toEqual({
      kind: 'term',
      from: '2026-11-30T15:00:00.000Z',
      to: '2026-12-15T15:00:00.000Z',
    });
    expect(periods(now, '2026-11-01', '2026-11-30')[2].to).toBe(
      '2026-11-30T15:00:00.000Z',
    );
    expect(() => periods(now, '2026-12-20', '2026-12-01')).toThrow();
    expect(() => periods(now, '2026-02-30', '2026-12-01')).toThrow();
  });
  it('floors progress, completes at 90% and preserves earlier completion', () => {
    const times = Array.from(
      { length: 9 },
      (_, i) => `2026-12-${String(i + 1).padStart(2, '0')} 12:00:00.000`,
    );
    expect(progressOf(times.slice(0, 5), 6, null)).toEqual({
      progress: 83,
      completedAt: null,
    });
    expect(progressOf(times, 10, null)).toEqual({
      progress: 90,
      completedAt: times[8],
    });
    expect(progressOf(times, 12, times[8])).toEqual({
      progress: 75,
      completedAt: times[8],
    });
    expect(progressOf([], 0, null)).toEqual({ progress: 0, completedAt: null });
  });
  it('denies admin, other departments and inactive employees', () => {
    for (const user of [
      { role: 'ADMIN' as const, department_key: null },
      { role: 'LEAD' as const, department_key: 'lab' as const },
    ])
      expect(() =>
        requireLearningAccess({ ...user, is_active: true }),
      ).toThrow();
    expect(() =>
      requireLearningAccess({
        role: 'STAFF',
        department_key: 'service',
        is_active: false,
      }),
    ).toThrow();
    for (const role of ['STAFF', 'LEAD'] as const)
      expect(() =>
        requireLearningAccess({
          role,
          department_key: 'service',
          is_active: true,
        }),
      ).not.toThrow();
  });
});
