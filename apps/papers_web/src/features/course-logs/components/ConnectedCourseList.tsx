'use client';
import Link from 'next/link';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { Button } from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import { improvementCourses, improvementKey } from '../api/improvements-v2';
export function ConnectedCourseList() {
  const session = useAuthenticatedIdentity();
  const query = useInfiniteQuery({
    queryKey: [...improvementKey, session?.user.id, 'courses'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => improvementCourses(pageParam, signal),
    getNextPageParam: (p) => p.next_cursor ?? undefined,
    enabled: !!session,
    retry: false,
  });
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <section data-workspace className="mx-auto w-full max-w-6xl space-y-6 p-6">
      <PageTitle>강좌 로그</PageTitle>
      <p className="text-sm text-muted-foreground">
        강좌별 개선 계획과 완료한 조치를 기록하세요.
      </p>
      {query.isPending && <p role="status">강좌를 불러오는 중…</p>}
      {query.isError && (
        <div role="alert">
          {query.error.message}
          <Button variant="outline" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      {query.isSuccess && !items.length && (
        <p>등록된 강좌가 없어요. 강좌 정보가 전달되면 여기에 표시됩니다.</p>
      )}
      <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
        {items.map((c) => (
          <li key={c.track_id}>
            <Link
              className="block space-y-2 rounded-xl border border-border p-5 text-foreground hover:bg-muted/40"
              href={
                '/departments/service/learning-logs/courses/' +
                encodeURIComponent(c.track_id)
              }
            >
              <p className="text-xs text-muted-foreground">{c.category_name}</p>
              <h2 className="text-lg font-semibold">{c.title}</h2>
              <span className="text-sm text-primary">개선 기록 보기 →</span>
            </Link>
          </li>
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          강좌 더 보기
        </Button>
      )}
    </section>
  );
}
