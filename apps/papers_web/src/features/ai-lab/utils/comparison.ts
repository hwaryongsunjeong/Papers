import { demoModels } from './models';
// Demonstration values only; no inference calls or benchmark measurements.
export const modelTones = ['#6176c9', '#8670c9', '#4f978a'];
export function demoAccuracy(model: string) {
  return [76, 91, 58, 84, 43][demoModels.indexOf(model)] ?? 70;
}
