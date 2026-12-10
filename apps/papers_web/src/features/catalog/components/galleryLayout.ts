/** The gallery and its loading state use the same responsive card geometry. */
export const galleryLayout = {
  grid: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4',
  preview: 'aspect-[32/21] w-full shrink-0 overflow-hidden bg-muted/70 p-2',
  metadata: 'grid w-full content-start gap-1.5 p-3 text-left',
} as const;
