import { demoModels } from './models';
// Demonstration values only; no inference calls or benchmark measurements.
/**
 * 모델 A·B·C 색(파랑·주황·청록). 같은 모델은 화면과 보고서에서 같은 색이다.
 * dataviz 검사기(밝기 범위, 채도, 색각 이상 구별, 대비)를 모든 쌍에서 통과한 값이다.
 */
export const modelTones = ['#4a6fd1', '#d0661f', '#1f9a78'];
export function demoAccuracy(model: string) {
  return [76, 91, 58, 84, 43][demoModels.indexOf(model)] ?? 70;
}
