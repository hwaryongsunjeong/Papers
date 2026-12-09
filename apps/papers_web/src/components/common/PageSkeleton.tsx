'use client';
import { usePathname } from 'next/navigation';
function Shape({ className = '' }: { className?: string }) {
  return <div className={`rounded-lg bg-muted ${className}`} />;
}
function Rows() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <Shape className="size-9 shrink-0" />
          <div className="flex-1 space-y-2">
            <Shape className="h-4 w-3/4" />
            <Shape className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
export function PageSkeleton({ variant }: { variant?: string }) {
  const path = usePathname() ?? '/';
  const kind =
    variant ??
    (path === '/reports'
      ? 'reports'
      : /templates|blocks|\/departments\/[^/]+\/documents$/.test(path)
        ? 'library'
        : /\/board(?:\/|$)/.test(path)
          ? 'board'
          : /ai-lab/.test(path)
            ? 'lab'
            : /calendar/.test(path)
              ? 'calendar'
              : /\/me$|settings/.test(path)
                ? 'profile'
                : /documents\/|\/docs\/|\/reports\/[^/]+$/.test(path)
                  ? 'document'
                  : /login|signup|password|onboarding|invite|verify-email|\/spaces\/new$/.test(
                        path,
                      )
                    ? 'auth'
                    : /\/omok$/.test(path)
                      ? 'chat'
                      : /\/guide$/.test(path)
                        ? 'guide'
                        : /\/dashboard\/learning$/.test(path)
                          ? 'status'
                          : /\/(privacy|terms)$/.test(path)
                            ? 'article'
                            : /\/contact$/.test(path)
                              ? 'form'
                              : /\/pricing$/.test(path)
                                ? 'plans'
                                : /\/(welcome|about)$/.test(path)
                                  ? 'landing'
                                  : path === '/' || path === '/preview/home'
                                    ? 'home'
                                    : 'table');
  return (
    <div
      role="status"
      aria-label="콘텐츠 로딩"
      aria-busy="true"
      data-page-skeleton={kind}
      className="w-full min-w-0 space-y-6"
    >
      <div aria-hidden className="space-y-6 motion-safe:animate-pulse">
        <div className="space-y-3">
          <Shape className="h-8 w-44" />
          <Shape className="h-4 w-64 max-w-full" />
        </div>
        {kind === 'status' ? (
          <div className="mx-auto flex min-h-[50dvh] max-w-lg flex-col items-center justify-center gap-5">
            <Shape className="size-32 rounded-full" />
            <Shape className="h-8 w-3/4" />
            <Shape className="h-4 w-full" />
            <Shape className="h-10 w-36" />
          </div>
        ) : kind === 'chat' ? (
          <div className="mx-auto flex min-h-[65dvh] max-w-3xl flex-col gap-6">
            <Shape className="size-20 self-center rounded-full" />
            <Shape className="h-24 w-4/5" />
            <Shape className="h-16 w-3/5 self-end" />
            <Shape className="mt-auto h-20 w-full" />
          </div>
        ) : kind === 'guide' || kind === 'plans' ? (
          <div className="grid gap-5 md:grid-cols-3">
            {Array.from({ length: kind === 'plans' ? 3 : 6 }, (_, i) => (
              <div key={i} className="space-y-5 rounded-xl bg-muted/30 p-6">
                <Shape className="size-12" />
                <Shape className="h-6 w-3/4" />
                <Shape className="h-24" />
                <Shape className="h-10" />
              </div>
            ))}
          </div>
        ) : kind === 'article' ? (
          <div className="mx-auto max-w-3xl space-y-8">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="space-y-3">
                <Shape className="h-6 w-1/3" />
                <Shape className="h-4" />
                <Shape className="h-4" />
                <Shape className="h-4 w-4/5" />
              </div>
            ))}
          </div>
        ) : kind === 'landing' ? (
          <>
            <div className="grid gap-8 md:grid-cols-2">
              <div className="my-auto space-y-5">
                <Shape className="h-12 w-4/5" />
                <Shape className="h-12 w-3/5" />
                <Shape className="h-5" />
                <Shape className="h-12 w-36" />
              </div>
              <Shape className="h-[50dvh]" />
            </div>
            <Shape className="h-40" />
          </>
        ) : kind === 'form' ? (
          <div className="mx-auto max-w-xl space-y-5">
            <Shape className="h-12" />
            <Shape className="h-12" />
            <Shape className="h-48" />
            <Shape className="h-12" />
          </div>
        ) : kind === 'library' ? (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_26%]">
            <div className="space-y-5">
              <Shape className="h-40" />
              <div className="flex justify-between gap-4">
                <Shape className="h-10 w-2/3" />
                <Shape className="h-10 w-24" />
              </div>
              <Shape className="h-8 w-3/4" />
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
                {Array.from({ length: 10 }, (_, i) => (
                  <Shape key={i} className="h-44" />
                ))}
              </div>
            </div>
            <Shape className="hidden min-h-[32rem] lg:block" />
          </div>
        ) : kind === 'board' ? (
          <>
            <Shape className="h-10 w-2/3" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="rounded-xl bg-muted/40 p-3">
                  <Shape className="mb-5 h-6 w-1/2" />
                  <Shape className="mb-3 h-32 bg-background" />
                  <Shape className="h-44 bg-background" />
                </div>
              ))}
            </div>
          </>
        ) : kind === 'lab' ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="space-y-6 rounded-xl bg-muted/40 p-5">
                  <Shape className="h-8" />
                  <Shape className="mx-auto aspect-square w-3/4 rounded-full" />
                  {Array.from({ length: 6 }, (_, j) => (
                    <Shape key={j} className="h-5" />
                  ))}
                </div>
              ))}
            </div>
            <Shape className="mx-auto h-14 w-3/4" />
          </>
        ) : kind === 'reports' ? (
          <div className="mx-auto max-w-[1200px] space-y-6">
            <div className="flex gap-3">
              <Shape className="h-11 w-80" />
              <Shape className="h-11 w-44" />
              <Shape className="h-11 w-44" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className="space-y-4 rounded-2xl border border-border/60 p-5"
                >
                  <Shape className="h-6 w-16" />
                  <Shape className="h-6 w-4/5" />
                  <Shape className="h-10" />
                  <Shape className="mt-6 h-4 w-1/2" />
                </div>
              ))}
            </div>
          </div>
        ) : kind === 'calendar' ? (
          <div className="grid gap-5 xl:grid-cols-[190px_minmax(0,1fr)]">
            <div className="space-y-6">
              <Shape className="h-10" />
              <Rows />
            </div>
            <div className="space-y-3 rounded-2xl border border-border/60 p-4">
              <div className="flex justify-between gap-4">
                <Shape className="h-10 w-32" />
                <Shape className="h-10 w-32" />
                <Shape className="h-10 w-32" />
              </div>
              <div className="grid grid-cols-7 gap-px bg-border/30">
                {Array.from({ length: 35 }, (_, i) => (
                  <Shape key={i} className="h-24 rounded-none bg-muted/40" />
                ))}
              </div>
            </div>
          </div>
        ) : kind === 'profile' ? (
          <div className="mx-auto grid max-w-[1080px] gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
            <Shape className="h-96" />
            <div className="space-y-6 rounded-xl bg-muted/40 p-6">
              <Shape className="h-6 w-24" />
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="space-y-3">
                  <Shape className="h-4 w-28" />
                  <Shape className={i === 2 ? 'h-32' : 'h-10'} />
                </div>
              ))}
              <Shape className="ml-auto h-9 w-20" />
            </div>
          </div>
        ) : kind === 'document' ? (
          <>
            <Shape className="h-12" />
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-6 p-8">
                <Shape className="h-8 w-2/3" />
                <Rows />
                <Rows />
              </div>
              <Shape className="hidden h-[34rem] lg:block" />
            </div>
          </>
        ) : kind === 'auth' ? (
          <div className="grid min-h-[60dvh] gap-10 md:grid-cols-2">
            <Shape className="hidden md:block" />
            <div className="my-auto space-y-6 p-6">
              <Shape className="h-10 w-2/3" />
              <Shape className="h-12" />
              <Shape className="h-12" />
              <Shape className="h-12" />
            </div>
          </div>
        ) : kind === 'home' ? (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-5">
              <Shape className="h-44" />
              <div className="grid gap-5 md:grid-cols-2">
                <Rows />
                <Rows />
              </div>
              <Shape className="h-32" />
            </div>
            <div className="space-y-5">
              <Shape className="h-96" />
              <Shape className="h-44" />
            </div>
          </div>
        ) : (
          <>
            <Shape className="h-10 w-1/2" />
            <Rows />
          </>
        )}
      </div>
    </div>
  );
}
