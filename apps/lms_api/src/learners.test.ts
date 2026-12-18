import { expect, it } from 'vitest';
import { maskGuardianEmail, utc } from './learners.js';
it('masks guardian addresses without returning the original local part', () => {
  expect(maskGuardianEmail('parent01@example.com')).toBe(
    'p*******1@example.com',
  );
  expect(maskGuardianEmail('a@example.com')).toBe('*******@example.com');
  expect(maskGuardianEmail('ab@example.com')).toBe('a*******@example.com');
  expect(maskGuardianEmail('malformed')).toBe('*******');
});
it('converts MySQL UTC datetimes without host timezone dependence', () => {
  expect(utc('2026-12-16 01:02:03.000')).toBe('2026-12-16T01:02:03.000Z');
});
