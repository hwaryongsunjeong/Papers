'use client';
import { useEffect } from 'react';
import { cva } from 'class-variance-authority';
import { useToastStore, type Toast } from '@/store/toast-store';

const toastVariants = cva(
  'pointer-events-auto w-max max-w-[calc(100vw-2rem)] rounded-xl px-4 py-3 text-[13px] text-white shadow-lg',
  {
    variants: {
      tone: {
        info: 'bg-zinc-900',
        success: 'bg-zinc-900',
        error: 'bg-[var(--pb-rejected-fg)]',
      },
    },
  },
);

// DEFAULT: 토스트는 2.5초 뒤 사라진다 (기존 화면 토스트와 같은 시간).
const TOAST_MS = 2500;

function ToastItem({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((state) => state.dismiss);
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(toast.id), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast.id, dismiss]);
  return (
    <p
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={toastVariants({ tone: toast.tone })}
    >
      {toast.message}
    </p>
  );
}

/** 화면 하단 가운데의 전역 토스트 영역. 루트 Provider에서 한 번만 렌더한다. */
export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex flex-col items-center gap-2">
      {toasts.map((item) => (
        <ToastItem key={item.id} toast={item} />
      ))}
    </div>
  );
}
