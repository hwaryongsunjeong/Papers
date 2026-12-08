'use client';
import { useRef, type ReactNode } from 'react';
import { useSpin } from '@/lib/motion/use-spin';
export function LoadingState({ children }: { children: ReactNode }) {
  const spinner = useRef<HTMLSpanElement>(null);
  useSpin(spinner);
  return (
    <div
      role="status"
      className="flex min-h-60 items-center justify-center gap-2.5 p-8 text-sm text-[#71717a]"
    >
      <span
        ref={spinner}
        aria-hidden
        className="size-4 rounded-full border-2 border-[#eee3e7] border-t-primary"
      />
      {children}
    </div>
  );
}
