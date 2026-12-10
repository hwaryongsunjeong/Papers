import { Shape, SkeletonTitle } from './Primitives';

export function EmployeeSkeleton() {
  return (
    <div className="flex w-full max-w-[1200px] self-center flex-col gap-5">
      <div className="flex items-start justify-between gap-4">
        <SkeletonTitle subtitle className="min-w-0 flex-1 pt-1" />
        <Shape className="h-11 w-24" />
      </div>
      <div className="rounded-xl bg-muted/60 px-4 py-3">
        <Shape className="h-5 w-4/5" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 rounded-xl bg-muted/40 p-5">
            <Shape className="h-4 w-20" />
            <Shape className="h-8 w-12" />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Shape className="h-11 w-full sm:w-80" />
        <Shape className="h-11 w-44" />
        <Shape className="ml-auto h-5 w-16 self-center" />
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <div className="min-w-[650px]">
          <Shape className="h-12 rounded-none" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="grid grid-cols-[1.4fr_1.8fr_1fr_1fr_1fr_1.4fr] items-center gap-5 border-t border-border/60 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                <Shape className="size-9 rounded-full" />
                <Shape className="h-4 w-16" />
              </div>
              {[0, 1, 2, 3, 4].map((j) => (
                <Shape key={j} className="h-4" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NotificationsSkeleton() {
  return (
    <div className="w-full max-w-[1040px] self-center">
      <SkeletonTitle className="mb-6" />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Shape className="h-5 w-28" />
        <div className="flex gap-2">
          <Shape className="h-11 w-32" />
          <Shape className="h-11 w-20" />
        </div>
      </div>
      <div className="mb-4.5 flex gap-2">
        {[64, 72, 88, 96].map((w) => (
          <Shape key={w} className="h-9 rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border/60">
        <div className="bg-muted/50 px-5 py-3">
          <Shape className="h-4 w-16" />
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-center gap-4 border-t border-border/50 px-5 py-5"
          >
            <Shape className="size-[38px] rounded-xl" />
            <div className="flex-1 space-y-2">
              <Shape className="h-3 w-32" />
              <Shape className="h-5 w-4/5" />
              <Shape className="h-3 w-24" />
            </div>
            <Shape className="h-4 w-16" />
            <Shape className="size-1.5 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
