'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';
export function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  return (
    <nav
      aria-label="페이지 이동"
      className="flex items-center justify-center gap-2 py-5"
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="이전 페이지"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft />
      </Button>
      {Array.from({ length: Math.max(1, pages) }, (_, i) => i + 1).map((n) => (
        <Button
          key={n}
          variant={n === page ? 'default' : 'ghost'}
          size="icon"
          aria-label={n + ' 페이지'}
          aria-current={n === page ? 'page' : undefined}
          onClick={() => onChange(n)}
        >
          {n}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="icon"
        aria-label="다음 페이지"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight />
      </Button>
    </nav>
  );
}
