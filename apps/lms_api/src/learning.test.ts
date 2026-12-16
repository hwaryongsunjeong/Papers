import { it, expect } from 'vitest';
import { quizScore } from './learning.js';
it('grades on the server as integer percentage', () => {
  expect(quizScore(0, 5)).toBe(0);
  expect(quizScore(3, 5)).toBe(60);
  expect(quizScore(2, 3)).toBe(67);
  expect(quizScore(5, 5)).toBe(100);
});
