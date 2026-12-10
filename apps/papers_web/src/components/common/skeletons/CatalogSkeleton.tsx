import { catalogClassNames } from '@/features/catalog/components/catalogStyles';
import { galleryLayout } from '@/features/catalog/components/galleryLayout';
import { Shape, SkeletonTitle, TextLines } from './Primitives';
export function CatalogSkeleton({ blocks = false }: { blocks?: boolean }) {
  return (
    <div data-workspace data-view={blocks ? '블록' : '템플릿'}>
      <SkeletonTitle className="mb-6" />
      <div
        className={catalogClassNames('libraryCanvas')}
        data-skeleton-region="columns"
      >
        <div className="min-w-0">
          <Shape className="mb-5 min-h-44 rounded-xl" />
          <div className="my-4 flex flex-wrap justify-between gap-3">
            <Shape className="h-10 w-full sm:w-[min(65%,420px)]" />
            {!blocks && <Shape className="ml-auto h-9 w-24" />}
          </div>
          <div className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-muted/40 p-1">
            {Array.from({ length: blocks ? 10 : 6 }, (_, i) => (
              <Shape key={i} className="h-8 w-20" />
            ))}
          </div>
          <div className={galleryLayout.grid}>
            {Array.from({ length: 12 }, (_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-border/60"
              >
                <div className={galleryLayout.preview}>
                  <Shape className="h-full rounded-b-none bg-white" />
                </div>
                <div className={galleryLayout.metadata}>
                  {!blocks && <Shape className="h-[20.5px] w-10" />}
                  <Shape className="h-[17.875px] w-2/3" />
                  <Shape className="h-[16.5px] w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={catalogClassNames('libraryPreview libraryIntro')}>
          <Shape className="mb-3 size-10 @max-[1000px]/workspace:hidden" />
          <Shape className="mt-6 h-[22.5px] w-56" />
          <div className="mt-3">
            <TextLines lines={2} />
          </div>
          <div className="mt-8 space-y-5">
            <Shape className="h-4 w-40" />
            <Shape className="h-4 w-48" />
            <Shape className="h-4 w-44" />
          </div>
        </div>
      </div>
    </div>
  );
}
