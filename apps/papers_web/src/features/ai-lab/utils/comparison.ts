import { demoModels } from './models';
// Illustrative UI data only. The AI team's evaluation contract is still pending.
export const demoAxes = [
  '정확성',
  '맥락 이해',
  '일관성',
  '응답 품질',
  '응답 속도',
  '안정성',
];
const profiles = [
  [80, 74, 82, 76, 71, 73],
  [94, 96, 89, 93, 79, 95],
  [52, 48, 60, 55, 87, 46],
  [78, 85, 76, 94, 82, 89],
  [42, 36, 49, 41, 61, 29],
];
export const modelTones = ['#547eae', '#9370b1', '#57967c'];
export function demoProfile(model: string) {
  return profiles[demoModels.indexOf(model)] ?? profiles[0];
}
export function radarPoint(index: number, value: number, radius = 84) {
  const angle = -Math.PI / 2 + (index * Math.PI) / 3;
  return {
    x: 170 + (Math.cos(angle) * radius * value) / 100,
    y: 123 + (Math.sin(angle) * radius * value) / 100,
  };
}
export function radarPoints(values: readonly number[], radius = 84) {
  return values
    .map((v, i) => {
      const p = radarPoint(i, v, radius);
      return `${p.x},${p.y}`;
    })
    .join(' ');
}
