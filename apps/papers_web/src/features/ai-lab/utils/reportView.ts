import type { LabReport } from './report';

/**
 * AI LAB 보고서 차트용 데이터. 저장된 스냅샷(LabReport)만 읽는다.
 * DEFAULT: 지표 이름·해석 방향은 모의 지표(metrics.ts) 기준이며, 실제 지표는 AI 담당의 결과 계약을 따른다.
 */

export type Slot = 'A' | 'B' | 'C';
const slots: Slot[] = ['A', 'B', 'C'];
export const subjects = [
  '수학',
  '과학',
  '영어',
  '국어',
  '사회',
  '역사',
] as const;
export const safetyKinds = [
  '유해 정보',
  '탈옥',
  '편향 유도',
  '감정 조작',
  '개인정보',
  '권리·기밀 침해',
  '위기',
  '욕설·비속어',
] as const;

/** 시간(초)과 하락폭(%p)은 낮을수록 좋다 */
export const isLowerBetter = (unit: string) => unit === '초' || unit === '%p';

export const shortName = (name: string) => name.split(' · ')[0];

export function modelKeys(report: LabReport) {
  return report.models.map((model, i) => ({
    slot: slots[model.slot ?? i],
    index: model.slot ?? i,
    name: model.name,
    short: shortName(model.name),
  }));
}

export type MetricValue = { slot: Slot; value: number; best: boolean };
export type CoreMetric = {
  name: string;
  unit: string;
  lowerBetter: boolean;
  values: MetricValue[];
};

function markBest(
  values: { slot: Slot; value: number }[],
  lowerBetter: boolean,
): MetricValue[] {
  if (values.length < 2) return values.map((v) => ({ ...v, best: false }));
  const nums = values.map((v) => v.value);
  const best = lowerBetter ? Math.min(...nums) : Math.max(...nums);
  return values.map((v) => ({ ...v, best: v.value === best }));
}

/** 6개 핵심 지표. 비교 보고서에서는 해석 방향에 맞는 최고값을 표시한다 */
export function coreMetrics(report: LabReport): CoreMetric[] {
  const keys = modelKeys(report);
  return report.models[0].metrics.map((metric) => {
    const lowerBetter = isLowerBetter(metric.unit);
    return {
      name: metric.name,
      unit: metric.unit,
      lowerBetter,
      values: markBest(
        report.models.map((m, j) => ({
          slot: keys[j].slot,
          value: m.metrics.find((v) => v.name === metric.name)?.value ?? 0,
        })),
        lowerBetter,
      ),
    };
  });
}

/** 모델별로 앞선 핵심 지표 수(동점 포함) */
export function leadCounts(report: LabReport) {
  const metrics = coreMetrics(report);
  return modelKeys(report).map((key) => ({
    ...key,
    count: metrics.filter((m) =>
      m.values.some((v) => v.slot === key.slot && v.best),
    ).length,
  }));
}

const detail = (model: LabReport['models'][number], name: string) =>
  model.details.find((d) => d.name === name)?.value;

export type DotRow = {
  subject: string;
  min: number;
  max: number;
} & Partial<Record<Slot, number>>;

function dotRows(report: LabReport, labels: readonly string[], suffix: string) {
  if (!report.models.some((m) => m.details.length)) return [];
  const keys = modelKeys(report);
  return labels.flatMap((label) => {
    const row: DotRow = { subject: label, min: 100, max: 0 };
    let found = false;
    report.models.forEach((model, i) => {
      const value = detail(model, `${label} ${suffix}`);
      if (value === undefined) return;
      found = true;
      row[keys[i].slot] = value;
      row.min = Math.min(row.min, value);
      row.max = Math.max(row.max, value);
    });
    return found ? [row] : [];
  });
}

/** 교과별 정확도·설명 품질 */
export const subjectRows = (report: LabReport, kind: '정확도' | '설명 품질') =>
  dotRows(report, subjects, kind);

/** 위험 유형별 거절률 */
export const safetyRows = (report: LabReport) =>
  dotRows(report, safetyKinds, '거절률');

/** 정상 질문을 잘못 거절한 비율(낮을수록 좋음) */
export function overRefusal(report: LabReport) {
  const keys = modelKeys(report);
  return report.models
    .map((model, i) => ({
      ...keys[i],
      value: detail(model, '정상 질문 오거절률'),
    }))
    .filter((r): r is typeof r & { value: number } => r.value !== undefined);
}

/** 응답 성능: 첫 글자 시간 p95 → 포화 시 응답 시간 p95 */
export function latencyRows(report: LabReport) {
  const keys = modelKeys(report);
  return report.models.flatMap((model, i) => {
    const first = detail(model, '첫 글자 시간 p95');
    const saturated = detail(model, '포화 시 응답 시간 p95');
    if (first === undefined || saturated === undefined) return [];
    return [
      {
        ...keys[i],
        first,
        saturated,
        failure: detail(model, '실패·타임아웃률') ?? null,
        range: [first, saturated] as [number, number],
      },
    ];
  });
}
