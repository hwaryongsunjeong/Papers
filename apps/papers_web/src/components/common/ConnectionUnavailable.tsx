'use client';
import Image from 'next/image';
import { CloudOff, LoaderCircle, RotateCw } from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui';

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}
export function useNetworkOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function ConnectionUnavailable({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  const online = useNetworkOnline();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const busy = online && retrying;
  return (
    <main className="grid min-h-dvh w-full place-items-center bg-background px-6 py-12 text-center">
      <section
        aria-labelledby="connection-title"
        className="flex w-full max-w-lg flex-col items-center gap-6"
      >
        <div
          aria-hidden="true"
          className="relative mb-2 grid h-56 w-64 place-items-center sm:h-64 sm:w-72"
        >
          <span className="absolute inset-x-0 bottom-2 h-44 rounded-[50%] bg-[#faf5ef] sm:h-48" />
          <span className="relative -rotate-6 overflow-hidden rounded-[2rem] border-[6px] border-white shadow-[0_12px_32px_#391b1710]">
            <Image
              src="/images/omok-profile.webp"
              alt=""
              width={176}
              height={176}
              priority
              className="size-40 sm:size-44"
            />
          </span>
          <span className="absolute right-0 top-1 grid size-16 place-items-center rounded-full bg-[#f6e8ec] text-primary ring-8 ring-background sm:size-20">
            <CloudOff className="size-7 sm:size-8" strokeWidth={1.5} />
          </span>
        </div>
        <div className="flex flex-col items-center gap-3">
          <span className="text-xs font-semibold tracking-[0.12em] text-primary">
            PAPERS
          </span>
          <h1
            id="connection-title"
            ref={heading}
            tabIndex={-1}
            className="m-0 text-2xl font-bold tracking-tight outline-none sm:text-3xl"
          >
            잠시 연결이 끊겼어요
          </h1>
          <p className="m-0 max-w-sm text-sm leading-7 text-muted-foreground">
            {online
              ? 'Papers에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'
              : '인터넷 연결을 확인해 주세요. 연결이 돌아오면 다시 확인할게요.'}
          </p>
        </div>
        <div className="flex w-full max-w-xs flex-col items-center gap-3">
          <Button
            type="button"
            disabled={busy || !online}
            onClick={onRetry}
            className="h-12 w-full rounded-full"
            aria-busy={busy}
          >
            {busy ? (
              <LoaderCircle
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
            ) : (
              <RotateCw aria-hidden="true" />
            )}
            {busy ? '연결 확인 중…' : '다시 연결'}
          </Button>
          <p
            role="status"
            aria-live="polite"
            className="m-0 min-h-5 text-xs leading-5 text-muted-foreground"
          >
            {busy
              ? '잠시만 기다려 주세요.'
              : !online
                ? '인터넷 연결을 기다리고 있어요.'
                : '연결되면 원래 화면으로 돌아가요.'}
          </p>
        </div>
      </section>
    </main>
  );
}
