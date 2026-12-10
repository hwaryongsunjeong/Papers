import { ExecutiveSkeleton } from './ExecutiveSkeleton';
import { pageLayouts } from '../pageLayouts';
import { Shape, ListRows, MiniCalendarSkeleton, TextLines } from './Primitives';
export function HomeSkeleton({ executive = false }: { executive?: boolean }) {
  if (executive)
    return (
      <ExecutiveSkeleton>
        <WorkNotesSkeleton />
      </ExecutiveSkeleton>
    );
  return (
    <div className={pageLayouts.employeeHome}>
      <Shape className="h-[32.5px] w-96" />
      <div className={pageLayouts.homeColumns} data-skeleton-region="columns">
        <div className="@container/desks flex min-w-0 flex-col gap-4">
          <div
            className="grid overflow-hidden rounded-xl bg-[#f3f4f6] @min-[600px]/desks:grid-cols-[minmax(0,1fr)_220px]"
            data-skeleton-region="briefing"
          >
            <div className="flex min-h-[132px] flex-col justify-between p-5">
              <Shape className="h-4 w-24" />
              <Shape className="h-[22.5px] w-72" />
              <Shape className="h-[18px]" />
              <Shape className="h-4 w-20" />
            </div>
            <div className="grid grid-cols-3 gap-3 bg-[#f4dfd6] p-5 @min-[600px]/desks:grid-cols-1 @min-[600px]/desks:gap-2">
              {[0, 1, 2].map((i) => (
                <Shape key={i} className="h-6" />
              ))}
            </div>
          </div>
          <div className={pageLayouts.homeDesks} data-skeleton-region="desks">
            {[0, 1].map((i) => (
              <div key={i} className="flex min-w-0 flex-col gap-3">
                <Shape className="h-6 w-28" />
                <Shape className="h-9 w-64" />
                <div
                  className={`min-h-56 rounded-xl px-4 py-1 ${i ? 'bg-[#f2f5f4]' : 'bg-[#fafafa]'}`}
                >
                  <ListRows />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div
          className="grid min-w-0 content-start gap-5 @min-[600px]/home:@max-[1000px]/home:grid-cols-2"
          data-skeleton-region="sidebar"
        >
          <div className="flex min-w-0 flex-col gap-3">
            <Shape className="h-[34.5px]" />
            <MiniCalendarSkeleton />
            <div className="space-y-2 rounded-xl bg-[#f8edf0] p-4">
              <Shape className="h-4 w-28" />
              <Shape className="h-4 w-full" />
            </div>
          </div>
          <div className="rounded-xl bg-[#f7f7f9] p-5">
            <Shape className="mb-3 h-[21px] w-28" />
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 py-2 [&+div]:mt-2"
              >
                <Shape className="size-9 bg-white" />
                <div className="flex-1 space-y-2">
                  <Shape className="h-3 w-12" />
                  <Shape className="h-3 w-28" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <WorkNotesSkeleton />
    </div>
  );
}
function WorkNotesSkeleton() {
  return (
    <div className="@container/notes mt-4 border-t border-border/70 pt-6">
      <Shape className="mb-4 h-[26px] w-28" />
      <div className="grid gap-4 @min-[950px]/notes:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Shape className="min-h-72 rounded-2xl" />
        <div className="grid gap-4 @min-[600px]/notes:@max-[950px]/notes:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="space-y-4 rounded-2xl border border-border/70 p-5"
            >
              <Shape className="h-4 w-36" />
              <TextLines />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
