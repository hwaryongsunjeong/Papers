'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui';
import {
  documentFeedKey,
  readDocumentHistoryV2,
  readDocumentCommentsV2,
} from '../api/feeds-v2';
const stages = {
  draft: '작성',
  review: '검토',
  confirmed: '확정',
  rejected: '반려',
};
const date = (value: string) =>
  new Date(value).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
function FeedControls({
  loading,
  error,
  more,
  fetching,
  retry,
  load,
}: {
  loading: boolean;
  error: Error | null;
  more: boolean;
  fetching: boolean;
  retry: () => void;
  load: () => void;
}) {
  return (
    <>
      {loading && (
        <p role="status" className="text-sm text-muted-foreground">
          불러오는 중…
        </p>
      )}
      {error && (
        <div role="alert" className="space-y-2">
          <p className="text-sm text-destructive">{error.message}</p>
          <Button variant="outline" onClick={retry} disabled={fetching}>
            다시 불러오기
          </Button>
        </div>
      )}
      {more && !error && (
        <Button variant="outline" disabled={fetching} onClick={load}>
          {fetching ? '불러오는 중…' : '더 보기'}
        </Button>
      )}
    </>
  );
}
function History({ id }: { id: string }) {
  const query = useInfiniteQuery({
    queryKey: documentFeedKey(id, 'history'),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readDocumentHistoryV2(id, pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <section
      aria-label="상태 이력"
      className="grid gap-4 rounded-2xl bg-white p-5 sm:p-8"
    >
      <h2 className="text-lg font-semibold">상태 이력</h2>
      <p className="text-xs text-muted-foreground">최근 변경부터 표시합니다.</p>
      {!query.isPending && !query.isError && !items.length && (
        <p className="text-sm text-muted-foreground">
          아직 상태 변경 이력이 없어요.
        </p>
      )}
      {!query.isError && (
        <ol className="grid gap-3">
          {items.map((item, index) => (
            <li key={index} className="rounded-xl bg-muted/50 p-4">
              <p className="text-sm font-medium">
                {item.from_status ? stages[item.from_status] : '생성'} →{' '}
                {stages[item.to_status]}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.actor.name} ·{' '}
                <time dateTime={item.created_at}>{date(item.created_at)}</time>
              </p>
              {item.reason && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                  {item.reason}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      <FeedControls
        loading={query.isPending}
        error={query.error}
        more={query.hasNextPage}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
        load={() => void query.fetchNextPage()}
      />
    </section>
  );
}
function Comments({ id }: { id: string }) {
  const query = useInfiniteQuery({
    queryKey: documentFeedKey(id, 'comments'),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readDocumentCommentsV2(id, pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const roles = { author: '작성자', reviewer: '리뷰어', cc: '참조자' };
  return (
    <section
      aria-label="댓글"
      className="grid gap-4 rounded-2xl bg-white p-5 sm:p-8"
    >
      <h2 className="text-lg font-semibold">댓글</h2>
      <p className="text-xs text-muted-foreground">최근 댓글부터 표시합니다.</p>
      {!query.isPending && !query.isError && !items.length && (
        <p className="text-sm text-muted-foreground">아직 댓글이 없어요.</p>
      )}
      {!query.isError && (
        <ul className="grid gap-3">
          {items.map((item) => (
            <li key={item.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <b>{item.author.name}</b>
                {item.author_role && (
                  <span className="text-xs text-muted-foreground">
                    {roles[item.author_role]}
                  </span>
                )}
                {item.comment_type === 'rejection' && (
                  <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-800">
                    반려 사유
                  </span>
                )}
                {item.parent_id && (
                  <span className="text-xs text-muted-foreground">답글</span>
                )}
              </div>
              <p className="my-2 whitespace-pre-wrap break-words text-sm">
                {item.text}
              </p>
              <p className="text-xs text-muted-foreground">
                <time dateTime={item.created_at}>{date(item.created_at)}</time>
                {item.edited_at ? ' · 수정됨' : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
      <FeedControls
        loading={query.isPending}
        error={query.error}
        more={query.hasNextPage}
        fetching={query.isFetching}
        retry={() => void query.refetch()}
        load={() => void query.fetchNextPage()}
      />
    </section>
  );
}
export function DocumentActivity({ id }: { id: string }) {
  return (
    <div className="grid gap-5">
      <History id={id} />
      <Comments id={id} />
    </div>
  );
}
