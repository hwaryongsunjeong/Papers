import { Layout, Right } from '@/components/common/AuthLayout';
import {
  Shape,
  SkeletonTitle,
  FilterBar,
  TextLines,
  ListRows,
} from './Primitives';
export function ReportsSkeleton() {
  return (
    <div className="w-full max-w-[1200px] self-center space-y-6">
      <div>
        <SkeletonTitle />
        <Shape className="h-[22px] w-96" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Shape className="h-11 w-full sm:w-80" />
        <Shape className="h-11 w-28" />
        <Shape className="h-11 w-28" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div
            key={i}
            className="flex min-h-56 flex-col rounded-2xl border border-border/70 p-5"
          >
            <Shape className="mb-6 h-6 w-16" />
            <Shape className="mb-2 h-3 w-20" />
            <Shape className="h-6 w-4/5" />
            <div className="mt-3">
              <TextLines lines={2} />
            </div>
            <Shape className="mt-auto h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
export function AccountSkeleton({ settings = false }: { settings?: boolean }) {
  return (
    <div className="w-full max-w-[1080px] self-center space-y-6 py-2">
      <div>
        <Shape className="h-[26px] w-32" />
        <Shape className="h-[36.5px] w-52" />
        <Shape className="mt-2 h-[26px] w-80" />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-xl bg-[#e6ebf0]">
          <div className="h-24 bg-[#344a5c]/70 px-6 pt-5">
            <Shape className="h-4 w-32 bg-white/30" />
          </div>
          <div className="px-6 pb-6">
            <Shape className="-mt-10 mb-4 size-[92px] rounded-full border-[6px] border-[#e6ebf0] bg-white" />
            <Shape className="h-8 w-24" />
            <Shape className="h-[16.5px] w-24" />
            <Shape className="h-12" />
            <Shape className="h-[16.5px] w-36" />
            <div className="mt-6 space-y-1">
              <Shape className="h-[43.5px]" />
              <Shape className="h-[43.5px]" />
            </div>
          </div>
        </div>
        <div className="space-y-5">
          {settings && <Shape className="h-9 w-44" />}
          <div className="rounded-xl bg-muted p-6 md:p-8">
            <Shape className="h-[22.5px] w-28" />
            {settings && <Shape className="mt-2 h-5 w-2/3" />}
            <div className="mt-6 space-y-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Shape className="h-[19.5px] w-24" />
                  <Shape
                    className={
                      !settings && i === 2 ? 'h-32 bg-white' : 'h-10 bg-white'
                    }
                  />
                  {!settings && i === 1 && (
                    <Shape className="h-[16.5px] w-60" />
                  )}
                </div>
              ))}
              {settings && <Shape className="h-[16.5px] w-60" />}
              <Shape className="ml-auto h-11 w-16" />
            </div>
          </div>
          {!settings && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Shape className="h-20 rounded-xl bg-[#e5ede9]" />
              <Shape className="h-20 rounded-xl bg-[#ebe7f0]" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export function AuthSkeleton({ fields = 2 }: { fields?: number }) {
  return (
    <Layout>
      <div className="relative flex min-h-64 flex-col justify-between rounded-xl bg-[#f7efe8] p-6 md:sticky md:top-4 md:h-[calc(100dvh-32px)] md:min-h-[540px]">
        <Shape className="h-8 w-32" />
        <div className="space-y-4 pb-8">
          <Shape className="mx-auto h-10 w-2/3" />
          <Shape className="mx-auto h-10 w-1/2" />
          <Shape className="mx-auto h-4 w-3/4" />
        </div>
      </div>
      <Right>
        <div className="space-y-6">
          <SkeletonTitle subtitle />
          {Array.from({ length: fields }, (_, i) => (
            <div key={i} className="space-y-2">
              <Shape className="h-4 w-32" />
              <Shape className="h-12" />
            </div>
          ))}
          <Shape className="h-12" />
          <Shape className="mx-auto h-4 w-32" />
        </div>
      </Right>
    </Layout>
  );
}
export function WorkNoteSkeleton() {
  return (
    <div className="@container/note w-full max-w-[1200px] self-center space-y-6 pb-8">
      <Shape className="h-9 w-24" />
      <div className="space-y-5 rounded-2xl bg-muted/50 p-8">
        <Shape className="h-5 w-32" />
        <Shape className="h-10 w-3/4" />
        <Shape className="h-5 w-2/3" />
      </div>
      <div className="grid gap-8 @min-[900px]/note:grid-cols-[minmax(0,1fr)_250px]">
        <div className="space-y-10">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-5">
              <Shape className="h-7 w-1/2" />
              <TextLines lines={5} />
            </div>
          ))}
        </div>
        <div className="space-y-6 rounded-xl bg-muted/30 p-5">
          <Shape className="h-5 w-28" />
          <TextLines lines={5} />
        </div>
      </div>
    </div>
  );
}
export function UtilitySkeleton({
  kind,
}: {
  kind:
    | 'table'
    | 'notifications'
    | 'chat'
    | 'status'
    | 'article'
    | 'form'
    | 'search';
}) {
  if (kind === 'status')
    return (
      <div className="grid min-h-[70dvh] content-center justify-items-center gap-5">
        <Shape className="size-36 rounded-full" />
        <Shape className="h-8 w-80" />
        <Shape className="h-4 w-96" />
        <Shape className="h-10 w-32" />
      </div>
    );
  if (kind === 'chat')
    return (
      <div className="flex min-h-[70dvh] w-full flex-col gap-5">
        <SkeletonTitle />
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
          <Shape className="size-20 self-center rounded-full" />
          <Shape className="h-24 w-4/5" />
          <Shape className="h-16 w-3/5 self-end" />
          <Shape className="mt-auto h-20" />
        </div>
      </div>
    );
  if (kind === 'article' || kind === 'form')
    return (
      <div className="mx-auto w-full max-w-3xl space-y-8 py-8">
        <SkeletonTitle subtitle />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-4">
            <Shape className="h-6 w-1/3" />
            {kind === 'form' ? (
              <Shape className={i === 3 ? 'h-32' : 'h-12'} />
            ) : (
              <TextLines lines={4} />
            )}
          </div>
        ))}
      </div>
    );
  return (
    <div className="w-full space-y-6">
      <SkeletonTitle subtitle />
      <FilterBar count={kind === 'table' ? 2 : 0} />
      {kind === 'table' ? (
        <div className="overflow-hidden rounded-xl border border-border/70">
          <Shape className="h-12 rounded-none" />
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="grid grid-cols-[2fr_2fr_1fr_1fr] gap-4 border-t border-border/50 p-4"
            >
              <Shape className="h-5" />
              <Shape className="h-5" />
              <Shape className="h-5" />
              <Shape className="h-5" />
            </div>
          ))}
        </div>
      ) : (
        <ListRows count={6} />
      )}
    </div>
  );
}
