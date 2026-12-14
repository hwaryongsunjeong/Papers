import { describe, expect, it } from 'vitest';
import { createLabSnapshot } from './report';
import { demoModels } from './models';
import {
  coreMetrics,
  isLowerBetter,
  latencyRows,
  leadCounts,
  modelKeys,
  subjectRows,
} from './reportView';

const three = createLabSnapshot(demoModels.slice(0, 3), 'prompts.csv', true);
const one = createLabSnapshot(demoModels.slice(0, 3), 'prompts.csv', true, 1);

describe('AI LAB 보고서 차트 데이터', () => {
  it('시간·하락폭 지표는 낮을수록 좋다', () => {
    expect(isLowerBetter('초')).toBe(true);
    expect(isLowerBetter('%p')).toBe(true);
    expect(isLowerBetter('%')).toBe(false);
  });

  it('모델 키는 저장된 자리(A·B·C)를 따른다', () => {
    expect(modelKeys(three).map((m) => m.slot)).toEqual(['A', 'B', 'C']);
    expect(modelKeys(one).map((m) => m.slot)).toEqual(['B']);
  });

  it('핵심 지표마다 해석 방향에 맞는 최고 모델을 고른다', () => {
    const metrics = coreMetrics(three);
    expect(metrics).toHaveLength(6);
    for (const metric of metrics) {
      const values = metric.values.map((v) => v.value);
      const best = metric.lowerBetter
        ? Math.min(...values)
        : Math.max(...values);
      expect(metric.values.filter((v) => v.best).map((v) => v.value)).toEqual(
        values.filter((v) => v === best),
      );
    }
  });

  it('단일 모델 보고서에는 최고 표시를 하지 않는다', () => {
    expect(coreMetrics(one).every((m) => m.values.every((v) => !v.best))).toBe(
      true,
    );
  });

  it('지표별 앞선 횟수의 합은 동점을 포함해 지표 수 이상이다', () => {
    const counts = leadCounts(three);
    expect(counts.reduce((sum, c) => sum + c.count, 0)).toBeGreaterThanOrEqual(
      6,
    );
  });

  it('교과별 행은 여섯 과목이고 모델마다 값이 있다', () => {
    const rows = subjectRows(three, '정확도');
    expect(rows.map((r) => r.subject)).toEqual([
      '수학',
      '과학',
      '영어',
      '국어',
      '사회',
      '역사',
    ]);
    expect(rows.every((r) => r.A !== undefined && r.C !== undefined)).toBe(
      true,
    );
    expect(rows[0].min).toBeLessThanOrEqual(rows[0].max);
  });

  it('응답 성능은 첫 글자 시간에서 포화 시간까지의 구간이다', () => {
    const rows = latencyRows(three);
    expect(rows).toHaveLength(3);
    for (const row of rows) expect(row.first).toBeLessThan(row.saturated);
  });

  it('세부 지표가 없는 예전 보고서는 빈 배열을 준다', () => {
    const old = {
      ...three,
      models: three.models.map((m) => ({ ...m, details: [] })),
    };
    expect(subjectRows(old, '정확도')).toEqual([]);
    expect(latencyRows(old)).toEqual([]);
  });
});
