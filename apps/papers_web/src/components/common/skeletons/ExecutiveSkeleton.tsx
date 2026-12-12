import type { ReactNode } from 'react';
import { pageLayouts } from '../pageLayouts';
import { Shape } from './Primitives';

/** 관리자 홈(ExecutiveHome)과 같은 배치의 로딩 화면 */
export function ExecutiveSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className={pageLayouts.employeeHome}>
      <div className="mt-4 mb-2 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <Shape className="h-5 w-28" />
          <Shape className="h-[42px] w-[min(100%,460px)]" />
        </div>
        <Shape className="h-10 w-32 rounded-full" />
      </div>
      <div className={pageLayouts.homeColumns} data-skeleton-region="columns">
        <div className="flex items-center gap-5 rounded-2xl bg-[#fbf3ea] p-6 @min-[1000px]/home:h-60">
          <Shape className="size-18 shrink-0 rounded-full bg-white" />
          <div className="flex-1 space-y-3 rounded-2xl bg-white p-5">
            <Shape className="h-4 w-48" />
            <Shape className="h-6 w-72" />
          </div>
        </div>
        <div className="space-y-3 rounded-2xl bg-[#f7f7f9] p-5">
          <Shape className="h-[21px] w-20" />
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Shape key={i} className="h-[74px] bg-white" />
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="space-y-3 rounded-2xl border border-border/70 p-6"
            >
              <Shape className="h-4 w-40" />
              <Shape className="h-6 w-72" />
              <Shape className="h-4 w-full" />
              <Shape className="h-4 w-2/3" />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <div className="space-y-2 rounded-2xl bg-[#f7f7f9] p-5">
            <Shape className="mb-3 h-[21px] w-28" />
            <Shape className="h-[60px] bg-white" />
            <Shape className="h-[60px] bg-white" />
          </div>
          <div className="flex-1 space-y-3 rounded-2xl bg-[#f7f7f9] p-5">
            <Shape className="h-[21px] w-20" />
            <Shape className="h-2.5 w-full rounded-full bg-white" />
            <Shape className="h-3 w-3/4" />
            <Shape className="h-3 w-2/3" />
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
