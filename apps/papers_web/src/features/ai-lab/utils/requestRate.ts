/**
 * 모델 하나를 평가할 때 보내는 초당 요청 수(기획서 v8 "초당 N개 요청" 옵션).
 * 세 모델에 같은 값을 적용한다. 실제 요청 제한 동작은 AI 담당이 정한다.
 */
export const requestRate = {
  min: 1,
  max: 100,
  step: 1,
  // DEFAULT: 기획서가 기본값을 정하지 않아 10회로 둔다.
  initial: 10,
} as const;

/** 슬라이더·입력 값을 1~100 사이 정수로 맞춘다 */
export function toRequestRate(value: number) {
  if (!Number.isFinite(value)) return requestRate.initial;
  return Math.min(
    requestRate.max,
    Math.max(requestRate.min, Math.round(value)),
  );
}
