/**
 * 모델 하나를 평가할 때 보내는 초당 요청 수(기획서 v8 "초당 N개 요청" 옵션).
 * 세 모델에 같은 값을 적용한다. 실제 요청 제한 동작은 AI 담당이 정한다.
 */
export const requestRate = {
  min: 1,
  max: 100,
  step: 1,
  // L4 GPU + vLLM 배치 효율과 응답 속도(P95) 균형을 맞추고 포화 테스트 동시성(4)과 일치시킨 기본값.
  initial: 4,
} as const;

const tickStep = 10;
/** 슬라이더 눈금: 최소값과 10회 단위. percent는 막대 왼쪽에서의 위치(0~100) */
export const requestRateTicks = [
  requestRate.min,
  ...Array.from(
    { length: requestRate.max / tickStep },
    (_, i) => (i + 1) * tickStep,
  ),
].map((value) => ({
  value,
  percent:
    ((value - requestRate.min) / (requestRate.max - requestRate.min)) * 100,
}));

/** 슬라이더·입력 값을 1~100 사이 정수로 맞춘다 */
export function toRequestRate(value: number) {
  if (!Number.isFinite(value)) return requestRate.initial;
  return Math.min(
    requestRate.max,
    Math.max(requestRate.min, Math.round(value)),
  );
}
