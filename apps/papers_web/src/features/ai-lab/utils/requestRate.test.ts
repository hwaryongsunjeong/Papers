import { describe, expect, it } from 'vitest';
import { requestRate, toRequestRate } from './requestRate';

describe('초당 전송 횟수', () => {
  it('1회부터 100회까지 1회 단위다', () => {
    expect(requestRate).toMatchObject({ min: 1, max: 100, step: 1 });
    expect(requestRate.initial).toBeGreaterThanOrEqual(requestRate.min);
    expect(requestRate.initial).toBeLessThanOrEqual(requestRate.max);
  });

  it('범위 밖 값은 끝값으로, 소수는 가까운 정수로 맞춘다', () => {
    expect(toRequestRate(0)).toBe(1);
    expect(toRequestRate(250)).toBe(100);
    expect(toRequestRate(12.6)).toBe(13);
    expect(toRequestRate(Number.NaN)).toBe(requestRate.initial);
  });
});
