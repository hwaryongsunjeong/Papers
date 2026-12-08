import { expect, it } from 'vitest';
import { cn } from './utils';

it('text-caption은 글자 크기라서 색상 클래스와 함께 남는다', () => {
  expect(cn('text-primary', 'text-caption text-muted-foreground')).toBe(
    'text-caption text-muted-foreground',
  );
  expect(cn('text-sm', 'text-caption')).toBe('text-caption');
});
