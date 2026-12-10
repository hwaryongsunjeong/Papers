import { ExecutiveSkeleton } from './ExecutiveSkeleton';
import { pageLayouts } from '../pageLayouts';
import { Shape, ListRows, TextLines } from './Primitives';
export function HomeSkeleton({ executive = false }: { executive?: boolean }) {
  if (executive)
    return (
      <ExecutiveSkeleton>
        <WorkNotesSkeleton />
      </ExecutiveSkeleton>
    );
  return (
    <div className={pageLayouts.employeeHome}>
      <div className={pageLayouts.homeColumns} data-skeleton-region="columns">
        <div className="@container/desks flex min-w-0 flex-col gap-4">
          <div className="mt-4 mb-2 flex flex-col gap-2.5">
            <Shape className="h-5 w-28" />
            <Shape className="h-[42px] w-[min(100%,460px)]" />
          </div>
          <div
            className="flex items-start gap-5 rounded-2xl bg-[#fbf3ea] p-6"
            data-skeleton-region="briefing"
          >
            <Shape className="size-18 shrink-0 rounded-full bg-white" />
            <div className="flex-1 space-y-3 rounded-2xl bg-white p-5">
              <Shape className="h-4 w-48" />
              <Shape className="h-6 w-72" />
              <Shape className="h-7 w-28 rounded-full" />
            </div>
          </div>
          <div className={pageLayouts.homeDesks} data-skeleton-region="desks">
            {[0, 1].map((i) => (
              <div key={i} className="flex min-w-0 flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <Shape className="h-6 w-28" />
                  <Shape className="h-9 w-52" />
                </div>
                <div
                  className={`min-h-56 flex-1 rounded-xl px-4 py-1 ${i ? 'bg-[#f2f5f4]' : 'bg-[#fafafa]'}`}
                >
                  <ListRows />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div
          className="flex min-w-0 flex-col gap-5"
          data-skeleton-region="sidebar"
        >
          <div className="space-y-3 rounded-xl bg-[#f7f7f9] p-5">
            <Shape className="h-[21px] w-28" />
            <div className="grid grid-cols-2 gap-2">
              <Shape className="h-[68px] bg-white" />
              <Shape className="h-[68px] bg-white" />
            </div>
            <Shape className="h-12 bg-white" />
          </div>
          <div className="flex-1 rounded-xl bg-[#f7f7f9] p-5">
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
