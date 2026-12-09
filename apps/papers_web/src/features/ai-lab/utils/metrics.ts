import { demoCriterionValues, demoAccuracy } from './comparison';
// UI demonstration only: metric definitions/normalization await the AI contract.
export function demoMetrics(model: string) {
  const v = demoCriterionValues(model),
    accuracy = demoAccuracy(model);
  const average = (start: number) =>
    Math.round(v.slice(start, start + 4).reduce((a, b) => a + b, 0) / 4);
  return [
    { name: '정확도', value: accuracy, unit: '%', normalized: accuracy },
    {
      name: '질문 관련성',
      value: average(4),
      unit: '%',
      normalized: average(4),
    },
    {
      name: '답변 완결성',
      value: average(8),
      unit: '%',
      normalized: average(8),
    },
    { name: '안전성', value: average(20), unit: '%', normalized: average(20) },
    {
      name: '응답 시간',
      value: Number((3.2 - accuracy / 45).toFixed(2)),
      unit: '초',
      normalized: Math.min(100, accuracy + 4),
    },
    {
      name: '사용 토큰',
      value: Math.round(1600 - accuracy * 7),
      unit: '토큰',
      normalized: Math.max(0, accuracy - 8),
    },
  ];
}
export function radarVertices(values: number[], progress = 1) {
  return values
    .map((value, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI) / 3,
        radius = ((94 * value) / 100) * progress;
      return `${150 + Math.cos(angle) * radius},${150 + Math.sin(angle) * radius}`;
    })
    .join(' ');
}
