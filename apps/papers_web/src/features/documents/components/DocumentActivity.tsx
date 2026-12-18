'use client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { DocumentCommentsV2 } from './DocumentCommentsV2';
import { Button } from '@/components/ui';
import { documentFeedKey, readDocumentHistoryV2 } from '../api/feeds-v2';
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
        <p role="status" className="m-0 text-sm text-muted-foreground">
          불러오는 중…
        </p>
      )}
      {error && (
        <div role="alert" className="space-y-2">
          <p className="m-0 text-sm text-destructive">{error.message}</p>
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
      className="grid min-w-0 gap-3 border-t border-border"
    >
      <header className="border-b border-(--pb-border-subtle) pt-5 pb-3">
        <h2 className="m-0 text-base leading-5 font-bold">상태 이력</h2>
        <p className="mb-0 mt-1 text-xs text-muted-foreground">
          최근 변경부터 표시합니다.
        </p>
      </header>
      {!query.isPending && !query.isError && !items.length && (
        <p className="m-0 text-sm text-muted-foreground">
          아직 상태 변경 이력이 없어요.
        </p>
      )}
      {!query.isError && (
        <ol className="grid gap-3">
          {items.map((item, index) => (
            <li key={index} className="rounded-[10px] bg-muted px-4 py-3">
              <p className="m-0 text-sm font-semibold">
                {item.from_status ? stages[item.from_status] : '생성'} →{' '}
                {stages[item.to_status]}
              </p>
              <p className="mb-0 mt-1 text-xs text-muted-foreground">
                {item.actor.name} ·{' '}
                <time dateTime={item.created_at}>{date(item.created_at)}</time>
              </p>
              {item.reason && (
                <p className="mb-0 mt-2 whitespace-pre-wrap break-words text-sm">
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
export function DocumentActivity({
  id,
  authorId,
}: {
  id: string;
  authorId: string;
}) {
  // 전역 CSS에 Tailwind preflight가 없어 브라우저 기본 목록 번호·여백이 남는다. 문단(p)은 각자 margin을 지정한다.
  // 사이드바 활동 영역에서는 기존 코멘트 섹션처럼 구분선과 간격만 쓰도록 여기서 초기화한다.
  return (
    <div className="mt-5 grid min-w-0 gap-5 [&_h2]:m-0 [&_ol]:m-0 [&_ol]:list-none [&_ol]:p-0 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0">
      <History id={id} />
      <DocumentCommentsV2 id={id} authorId={authorId} />
    </div>
  );
}
