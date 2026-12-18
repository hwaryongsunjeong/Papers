import { it, expect } from 'vitest';
import { freshnessMessage } from './CourseFreshness';
it('warns only after 30 minutes and does not invent a timestamp', () => {
  const now = Date.parse('2026-12-18T00:30:00Z');
  expect(freshnessMessage('2026-12-18T00:00:00Z', now)).toBeNull();
  expect(freshnessMessage('2026-12-18T00:00:00Z', now + 1)).toContain(
    '30분 전',
  );
  expect(freshnessMessage('2026-12-18T00:00:00Z', now + 60000)).toContain(
    '31분 전',
  );
  expect(freshnessMessage('invalid', now)).toBeNull();
});
