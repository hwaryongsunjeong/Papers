'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  documentsQuerySchema,
  documentKindSchema,
  documentStatusSchema,
  type DocumentSummary,
} from '@papers/schemas';
import { Button, Input, FormSelect } from '@/components/ui';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { documentListKey } from '@/features/documents/api/documents-v2';
import { kindLabels } from '@/features/department/schemas/board';
import { departmentName } from '@/features/department/utils/identity';
import { highlight } from './SearchHighlight';
import { documentSearchParams, searchDocumentsV2 } from '../api/documents-v2';
const statuses = {
  draft: '작성',
  review: '검토',
  confirmed: '확정',
  rejected: '반려',
} as const;
export function DocumentSearchV2({
  initial,
  filters = {},
}: {
  initial: string;
  filters?: Record<string, string | undefined>;
}) {
  const session = useAuthenticatedIdentity()!;
  const router = useRouter();
  const [text, setText] = useState(initial);
  const parsed = documentsQuerySchema.safeParse({
    q: initial,
    department_key: filters.department_key || undefined,
    status: filters.status || undefined,
    kind: filters.kind || undefined,
    starred: filters.starred || undefined,
    sort: filters.sort || undefined,
    limit: 20,
  });
  const selection = parsed.success ? parsed.data : null;
  const term = selection?.q ?? '';
  const enabled = !!selection && !!term;
  const query = useInfiniteQuery({
    queryKey: [
      ...documentListKey,
      'search',
      session.user.id,
      selection ? documentSearchParams(selection).toString() : initial,
    ],
    enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      searchDocumentsV2(selection!, pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const items: DocumentSummary[] = Array.from(
    new Map(
      (query.data?.pages.flatMap((page) => page.items) ?? []).map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  );
  function search(patch: Record<string, string> = {}) {
    const params = new URLSearchParams();
    for (const key of ['department_key', 'status', 'kind', 'starred', 'sort'])
      if (filters[key]) params.set(key, filters[key]!);
    params.set('q', text.trim());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push('/search?' + params.toString());
  }
  return (
    <main className="mx-auto grid w-full max-w-5xl gap-5 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-bold">문서 검색</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {session.user.role === 'ADMIN'
            ? '두 부서의 확정 문서를 검색합니다.'
            : '내 부서 문서의 제목과 본문을 검색합니다.'}
        </p>
      </header>
      <form
        className="flex gap-2"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <Input
          type="search"
          aria-label="문서 검색어"
          name="q"
          value={text}
          maxLength={200}
          placeholder="제목 또는 본문 검색"
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit">검색</Button>
      </form>
      <div className="flex flex-wrap items-end gap-3">
        {session.user.role === 'ADMIN' && (
          <label className="grid gap-1 text-sm">
            부서
            <FormSelect
              aria-label="검색 부서"
              value={filters.department_key ?? ''}
              onValueChange={(value) => search({ department_key: value })}
            >
              <option value="">전체 부서</option>
              <option value="service">서비스팀</option>
              <option value="lab">LAB팀</option>
            </FormSelect>
          </label>
        )}
        <label className="grid gap-1 text-sm">
          문서 상태
          <FormSelect
            aria-label="검색 상태"
            value={filters.status ?? ''}
            onValueChange={(value) => search({ status: value })}
          >
            <option value="">전체 상태</option>
            {documentStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {statuses[status]}
              </option>
            ))}
          </FormSelect>
        </label>
        <label className="grid gap-1 text-sm">
          문서 종류
          <FormSelect
            aria-label="검색 문서 종류"
            value={filters.kind ?? ''}
            onValueChange={(value) => search({ kind: value })}
          >
            <option value="">전체 종류</option>
            {documentKindSchema.options.map((kind) => (
              <option key={kind} value={kind}>
                {kindLabels[kind]}
              </option>
            ))}
          </FormSelect>
        </label>
        <label className="grid gap-1 text-sm">
          정렬
          <FormSelect
            aria-label="검색 정렬"
            value={filters.sort ?? 'updated_at:desc'}
            onValueChange={(value) => search({ sort: value })}
          >
            <option value="updated_at:desc">최근 수정순</option>
            <option value="title:asc">제목순</option>
            <option value="priority:desc">우선순위순</option>
          </FormSelect>
        </label>
        <Button
          variant="outline"
          aria-pressed={filters.starred === 'true'}
          onClick={() =>
            search({ starred: filters.starred === 'true' ? '' : 'true' })
          }
        >
          즐겨찾기만
        </Button>
        <Button
          variant="ghost"
          onClick={() =>
            router.push('/search?q=' + encodeURIComponent(text.trim()))
          }
        >
          필터 초기화
        </Button>
      </div>
      {!parsed.success ? (
        <p role="alert">
          검색 조건이 올바르지 않습니다. 검색어는 200자 이내로 입력하고 필터를
          초기화해 주세요.
        </p>
      ) : !term ? (
        <p className="py-10 text-center text-muted-foreground">
          검색어를 입력해 주세요.
        </p>
      ) : (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {query.isPending
              ? '검색 중…'
              : `“${term}” 검색 결과 ${items.length}건${query.hasNextPage ? ' · 더 불러올 수 있어요' : ''}`}
          </p>
          {query.isError && (
            <div
              role="alert"
              className="space-y-3 rounded-xl bg-destructive/5 p-4"
            >
              <p>{query.error.message}</p>
              <Button
                variant="outline"
                disabled={query.isFetching}
                onClick={() =>
                  void (query.isFetchNextPageError
                    ? query.fetchNextPage()
                    : query.refetch())
                }
              >
                검색 다시 시도
              </Button>
            </div>
          )}
          {!query.isPending && !query.isError && items.length === 0 && (
            <p className="py-10 text-center text-muted-foreground">
              검색 결과가 없어요. 다른 검색어나 필터를 사용해 보세요.
            </p>
          )}
          <ul className="grid gap-3" aria-label="문서 검색 결과">
            {items.map((doc) => (
              <li key={doc.id}>
                <Link
                  href={'/documents/' + doc.id}
                  aria-label={doc.title + ' 문서 열기'}
                  className="block rounded-2xl border border-border bg-background p-5 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <h2 className="break-words text-lg font-semibold">
                    {highlight(doc.title, term)}
                  </h2>
                  <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span>{departmentName[doc.department_key]}</span>
                    <span>{kindLabels[doc.kind]}</span>
                    <span>{statuses[doc.status]}</span>
                    <span>{doc.author.name}</span>
                    <time dateTime={doc.updated_at}>
                      {new Date(doc.updated_at).toLocaleDateString('ko-KR')}
                    </time>
                    {doc.starred && <span>즐겨찾기</span>}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {query.hasNextPage && (
            <Button
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? '불러오는 중…' : '검색 결과 더 보기'}
            </Button>
          )}
        </>
      )}
    </main>
  );
}
