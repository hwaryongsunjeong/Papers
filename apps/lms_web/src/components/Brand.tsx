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
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden>
        <path d="M2 6L17 11V33L2 27Z" fill="#a22346" />
        <path d="M19 11L34 6V27L19 33Z" fill="#cc4260" />
        <path d="M18 9L7 4L21 1L30 4Z" fill="#f18b70" />
      </svg>
      <span className="whitespace-nowrap text-[17px] font-extrabold tracking-[-.055em] sm:text-xl">
        에듀페이퍼스
      </span>
    </Link>
  );
}
