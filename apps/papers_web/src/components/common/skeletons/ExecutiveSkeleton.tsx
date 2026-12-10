import type { ReactNode } from 'react';
import { Shape, TextLines } from './Primitives';

export function ExecutiveSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="@container/executive w-full min-w-0 space-y-6 pb-8">
      <div className="flex min-h-[84.5px] flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Shape className="h-[18px] w-48" />
          <Shape className="h-[32.5px] w-96" />
          <Shape className="h-[18px] w-80" />
        </div>
        <Shape className="h-9 w-24" />
      </div>
      <div className="grid gap-3 @min-[520px]/executive:grid-cols-2 @min-[1000px]/executive:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex min-h-[84.5px] items-center gap-4 rounded-xl border border-border/70 p-4"
          >
            <Shape className="size-10" />
            <div className="min-w-0 flex-1 space-y-3">
              <Shape className="h-5" />
              <Shape className="h-3 w-3/4" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid overflow-hidden rounded-2xl bg-[#f8f0ed] @min-[850px]/executive:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 p-6 sm:p-7">
          <Shape className="h-[16.5px] w-52" />
          <Shape className="mb-3 mt-4 h-8 w-96" />
          <Shape className="mb-5 h-[22.75px] w-3/4" />
          <Shape className="h-[19.5px] w-24" />
        </div>
        <div className="flex min-h-[194.75px] flex-col justify-center gap-4 bg-[#7c2032] p-6">
          <Shape className="h-[14.5px] w-32 bg-white/20" />
          {[0, 1].map((i) => (
            <div key={i} className="space-y-1 border-t border-white/15 pt-3">
              <Shape className="h-[17.5px] w-20 bg-white/20" />
              <Shape className="h-[14.5px] w-32 bg-white/20" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid items-start gap-5 @min-[1100px]/executive:grid-cols-[minmax(0,1fr)_340px]">
        <div className="@container/overview min-w-0 rounded-2xl border border-border/70 p-6">
          <div className="mb-5 space-y-4 py-3">
            <Shape className="h-6 w-44" />
            <Shape className="h-3 w-64" />
          </div>
          <div className="grid gap-5 @min-[600px]/overview:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="min-w-0">
                <Shape className="mb-4 h-[19.5px] w-32" />
                <Shape className="aspect-[580/226]" />
              </div>
            ))}
          </div>
          <Shape className="mt-4 h-[42.5px] rounded-xl" />
        </div>
        <div className="rounded-2xl bg-[#f7f6f8] p-6">
          <Shape className="my-4 h-6 w-24" />
          <Shape className="mb-4 h-[19.5px] w-32" />
          <Shape className="mx-auto size-48 rounded-full" />
          <div className="mx-auto mt-6 w-32">
            <TextLines />
          </div>
        </div>
      </div>
      <div className="grid gap-5 @min-[700px]/workspace:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-border/70 p-5">
            <Shape className="my-3 h-6 w-28" />
            {[0, 1].map((j) => (
              <div key={j} className="space-y-3 border-t border-border/60 py-4">
                <Shape className="h-3 w-44" />
                <Shape className="h-5 w-3/4" />
                <TextLines lines={2} />
              </div>
            ))}
          </div>
        ))}
      </div>
      {children}
    </div>
  );
}
