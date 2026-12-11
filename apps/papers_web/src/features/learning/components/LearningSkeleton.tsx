import {
  FilterBar,
  Shape,
  SkeletonTitle,
} from '@/components/common/skeletons/Primitives';

/** 학습 로그를 불러오는 동안 실제 배치(머리말 · 필터 · 발견 · KPI 4칸 · 카드 그리드)와 같은 뼈대 */
export function LearningSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="학습 로그를 불러오고 있어요"
      className="flex flex-col gap-4"
    >
      <SkeletonTitle subtitle />
      <FilterBar count={5} />
      <Shape className="h-[118px] w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 @min-[520px]/learning:grid-cols-2 @min-[800px]/learning:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Shape key={i} className="h-[116px] w-full rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 @min-[1000px]/learning:grid-cols-12">
        <Shape className="h-[420px] w-full rounded-xl @min-[1000px]/learning:col-span-5" />
        <Shape className="h-[420px] w-full rounded-xl @min-[1000px]/learning:col-span-7" />
      </div>
    </div>
  );
}
