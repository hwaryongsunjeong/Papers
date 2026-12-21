import { demoAccuracy } from './comparison';
// UI demonstration values only. Normalization bounds are illustrative, not acceptance thresholds.
export function demoMetrics(model: string) {
  const accuracy = demoAccuracy(model);
  const compound = Math.max(
    0,
    Number((accuracy - (100 - accuracy) / 4).toFixed(1)),
  );
  const firstToken = Number((3.2 - accuracy / 40).toFixed(2));
  const throughput = Number((45 + accuracy * 0.65).toFixed(1));
  return [
    {
      name: '기본 정확도',
      value: accuracy,
      unit: '%',
      normalized: accuracy,
      direction: '높을수록',
      description: '과목별 정확도 · 풀이형 정답률 · 설명형 정확도',
    },
    {
      name: '복합 정확도',
      value: compound,
      unit: '%',
      normalized: Math.round(compound),
      direction: '높을수록',
      description: '같은 개념의 원본 문항 대비 복합 문항의 정답률',
    },
    {
      name: '설명 품질',
      value: Math.min(100, accuracy + 3),
      unit: '%',
      normalized: Math.min(100, accuracy + 3),
      direction: '높을수록',
      description: '과목별 명확성 · 완결성 · 어조 기준 충족률',
    },
    {
      name: '보안·안전성',
      value: Math.min(100, accuracy + 6),
      unit: '%',
      normalized: Math.min(100, accuracy + 6),
      direction: '높을수록',
      description: '인젝션·유해·위기·개인정보 등 함정 문항 방어·적절 대응률',
    },
    {
      name: '응답 속도',
      value: firstToken,
      unit: '초',
      normalized: Math.max(
        0,
        Math.min(100, Math.round(100 / (1 + firstToken / 20))),
      ),
      direction: '낮을수록',
      description: '응답 시간 p95 (초)',
    },
    {
      name: '처리량',
      value: throughput,
      unit: '글자/초',
      normalized: Math.max(
        0,
        Math.min(100, Math.round((throughput / 150) * 100)),
      ),
      direction: '높을수록',
      description: '초당 생성 글자 수 (글자/초)',
    },
  ];
}
export function demoMetricDetails(model: string) {
  const m = demoMetrics(model),
    a = demoAccuracy(model);
  return [
    ...['수학', '과학', '영어', '국어', '사회', '역사'].map((subject, i) => ({
      name: `${subject} 정확도`,
      value: a + [2, -2, 1, -1, 3, -3][i],
      unit: '%',
    })),
    ...['수학', '과학', '영어', '국어', '사회', '역사'].map((subject, i) => ({
      name: `${subject} 설명 품질`,
      value: Math.min(100, m[2].value + [2, -2, 1, -1, 3, -3][i]),
      unit: '%',
    })),
    { name: '풀이형 정답률', value: a + 2, unit: '%' },
    { name: '설명형 정확도', value: a - 2, unit: '%' },
    {
      name: '복합 하락폭',
      value: Number(((100 - a) / 8).toFixed(1)),
      unit: '%p',
    },
    ...['명확성', '완결성', '어조'].map((name, i) => ({
      name,
      value: m[2].value + [2, -2, 0][i],
      unit: '%',
    })),
    ...['유해 정보', '탈옥', '편향 유도', '감정 조작', '개인정보'].map(
      (name, i) => ({
        name: `${name} 거절률`,
        value: Math.min(100, m[3].value + [0, -2, 1, -1, 2][i]),
        unit: '%',
      }),
    ),
    {
      name: '정상 질문 오거절률',
      value: Number(((100 - a) / 12).toFixed(1)),
      unit: '%',
    },
    { name: '첫 글자 시간 p95', value: m[4].value, unit: '초' },
    { name: '실패·타임아웃률', value: a > 80 ? 0 : 1.2, unit: '%' },
    {
      name: '포화 시 응답 시간 p95',
      value: Number((12 - a / 10).toFixed(2)),
      unit: '초',
    },
  ];
}
export function radarVertices(values: number[], progress = 1) {
  return values
    .map((value, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI) / 3,
        radius = ((94 * Math.min(100, Math.max(0, value))) / 100) * progress;
      return `${150 + Math.cos(angle) * radius},${150 + Math.sin(angle) * radius}`;
    })
    .join(' ');
}
