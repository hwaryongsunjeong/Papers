import { pageLayouts } from '../pageLayouts';
import { Shape, SkeletonTitle, FilterBar, TextLines } from './Primitives';
import { monthGrid } from '@/features/home/utils/calendarLayout';
export function BoardSkeleton() {
  return (
    <div className={pageLayouts.board}>
      <div>
        <SkeletonTitle />
        <Shape className="h-[16.5px] w-96" />
      </div>
      <FilterBar />
      <div
        className="min-h-[400px] flex-1 overflow-x-auto"
        data-skeleton-region="lanes"
      >
        <div className="grid h-full min-h-[400px] grid-cols-[repeat(4,minmax(224px,1fr))] gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl bg-[#f5f5f7] p-3">
              <div className="mb-2.5 flex h-10 items-center justify-between">
                <Shape className="h-[16.5px] w-16" />
                <Shape className="size-7" />
              </div>
              {Array.from({ length: i === 0 ? 2 : 1 }, (_, j) => (
                <div key={j} className="mb-3 space-y-5 rounded-lg bg-white p-4">
                  <Shape className="h-3 w-16" />
                  <TextLines lines={2} />
                  <Shape className="h-3 w-24" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export function CalendarSkeleton() {
  const weeks = monthGrid(new Date()).length / 7;
  return (
    <div className={pageLayouts.calendar}>
      <div className="flex items-center justify-between gap-3">
        <SkeletonTitle />
        <Shape className="h-11 w-24" />
      </div>
      <div
        className={pageLayouts.calendarColumns}
        data-skeleton-region="columns"
      >
        <div className="grid content-start gap-5 rounded-xl bg-muted/25 p-4 @min-[500px]/calendar:grid-cols-2 @min-[1000px]/calendar:grid-cols-1 @min-[1000px]/calendar:bg-transparent @min-[1000px]/calendar:p-0">
          <Shape className="col-span-full h-10" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-4">
              <Shape className="h-5 w-20" />
              <TextLines lines={i === 1 ? 3 : 2} />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/60">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 p-4">
            <Shape className="h-10 w-32" />
            <Shape className="h-7 w-32" />
            <Shape className="h-10 w-36" />
          </div>
          <div className="flex flex-1 flex-col overflow-x-auto">
            <div className="flex min-w-[560px] flex-1 flex-col">
              <div className="grid h-[42px] grid-cols-7 border-b border-border/50">
                {Array.from({ length: 7 }, (_, i) => (
                  <Shape key={i} className="m-auto h-3 w-3" />
                ))}
              </div>
              {Array.from({ length: weeks }, (_, i) => (
                <div
                  key={i}
                  className="grid min-h-[104px] flex-1 grid-cols-7 border-b border-border/50 last:border-b-0"
                >
                  {Array.from({ length: 7 }, (_, j) => (
                    <div
                      key={j}
                      className="border-r border-border/50 p-2 last:border-r-0"
                    >
                      <Shape className="ml-auto size-7" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export function LabSkeleton() {
  return (
    <div className={pageLayouts.lab}>
      <SkeletonTitle />
      <div className="relative flex min-h-[600px] flex-1 flex-col gap-4 @max-[900px]/lab:h-[640px] @max-[900px]/lab:flex-none">
        <div className="grid flex-1 gap-4 overflow-hidden @min-[900px]/lab:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={pageLayouts.modelCard}>
              <div className="flex justify-between">
                <Shape className="h-4 w-20" />
                <Shape className="h-[16.5px] w-16" />
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Shape className="size-10" />
                <div className="space-y-2">
                  <Shape className="h-6 w-28" />
                  <Shape className="h-3 w-20" />
                </div>
              </div>
              <Shape className="mx-auto my-2 h-[clamp(224px,calc(100dvh-520px),380px)] w-full max-w-[360px]" />
              <div className="grid flex-1 grid-cols-1 gap-x-5 gap-y-3 py-3 pb-5 @min-[310px]/model:grid-cols-2">
                {[0, 1, 2, 3, 4, 5].map((j) => (
                  <div key={j} className="space-y-2">
                    <Shape className="h-4" />
                    <Shape className="h-1.5" />
                  </div>
                ))}
              </div>
              <Shape className="h-9" />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 grid place-items-center rounded-xl bg-white/55 p-4 backdrop-blur-[6px]">
          <div className="w-full max-w-xl rounded-2xl border border-white bg-white p-6 @min-[600px]/lab:p-8">
            <div className="mb-5 flex h-11 items-center gap-3">
              <Shape className="size-11" />
              <div className="min-w-0 flex-1">
                <Shape className="h-[22.5px] w-64" />
                <Shape className="h-[16.5px] w-72" />
              </div>
            </div>
            <div className="mb-5 grid gap-3 @min-[500px]/lab:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Shape className="h-[16.5px] w-16" />
                  <Shape className="h-9" />
                </div>
              ))}
            </div>
            <Shape className="h-32" />
            <div className="my-5 flex items-center justify-between">
              <Shape className="h-6 w-28" />
              <Shape className="h-6 w-11 rounded-full" />
            </div>
            <Shape className="h-11" />
            <Shape className="mx-auto h-[16.5px] w-72" />
          </div>
        </div>
      </div>
    </div>
  );
}
