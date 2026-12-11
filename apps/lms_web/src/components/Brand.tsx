import Link from 'next/link';
import { cn } from '@/lib/cn';

/** 에듀페이퍼스 로고: 접힌 종이 모양 마크 + 워드마크 */
export function Brand({ className }: { className?: string }) {
  return (
    <Link
      href="/courses"
      className={cn('flex items-center gap-2 no-underline', className)}
      aria-label="에듀페이퍼스 홈"
    >
      <span className="relative grid size-8 place-items-center overflow-hidden rounded-lg bg-brand text-white">
        <span className="absolute top-0 right-0 size-3 rounded-bl-md bg-white/35" />
        <span className="text-sm font-extrabold">e</span>
      </span>
      <span className="text-lg font-extrabold tracking-tight text-ink">
        에듀<span className="text-brand">페이퍼스</span>
      </span>
    </Link>
  );
}
