import { describe, expect, it } from 'vitest';
import { cn, formatDay } from './utils';

it('text-caption은 글자 크기라서 색상 클래스와 함께 남는다', () => {
  expect(cn('text-primary', 'text-caption text-muted-foreground')).toBe(
    'text-caption text-muted-foreground',
  );
  expect(cn('text-sm', 'text-caption')).toBe('text-caption');
});

describe('formatDay', () => {
  it('목록·칸반과 같은 YYYY.MM.DD로 보여 준다(로컬 날짜 기준)', () => {
    expect(formatDay(new Date(2026, 11, 8, 23, 30).toISOString())).toBe(
      '2026.12.08',
    );
  });
});
