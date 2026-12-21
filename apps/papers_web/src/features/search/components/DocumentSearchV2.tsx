'use client';
import {
  Search as SearchIcon,
  X,
  FileText,
  Star,
  RotateCcw,
  LockKeyhole,
  ChartColumn,
  BookOpen,
  FlaskConical,
  FileSearch,
  Files,
  ChevronRight,
} from 'lucide-react';
import { moveGroupFocus } from '../utils/discoveryKeyboard';
import { Workspace } from '@/features/workspace/components/UI';
import { searchClassNames } from './searchStyles';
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
import { Button, FormSelect } from '@/components/ui';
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
const kinds = {
  general: [FileText, 'bg-slate-100 text-slate-600'],
  lms_summary: [Files, 'bg-blue-50 text-blue-700'],
  lms_parent: [BookOpen, 'bg-orange-50 text-orange-800'],
  lab_report: [FlaskConical, 'bg-violet-50 text-violet-700'],
  lms_course: [ChartColumn, 'bg-teal-50 text-teal-700'],
} as const;
const statusTone = {
  draft: 'bg-muted text-muted-foreground',
  review: 'bg-amber-50 text-amber-800',
  confirmed: 'bg-teal-50 text-teal-800',
  rejected: 'bg-rose-50 text-rose-800',
};
const date = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
function Result({ doc, term }: { doc: DocumentSummary; term: string }) {
  const [Icon, tone] = kinds[doc.kind];
  return (
    <li>
      <Link
        href={'/documents/' + doc.id}
        aria-label={doc.title + ' 문서 열기'}
        className={searchClassNames('discoveryResult')}
      >
        <span
          className={
            'grid size-10 shrink-0 place-items-center rounded-xl ' + tone
          }
        >
          <Icon size={20} aria-hidden />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <h2>{highlight(doc.title, term)}</h2>
            {doc.starred && (
              <Star
                aria-label="즐겨찾기"
                size={15}
                className="shrink-0 fill-amber-400 text-amber-500"
              />
            )}
          </div>
          <div className={searchClassNames('discoveryResultMeta')}>
            <span>{kindLabels[doc.kind]}</span>
            <span aria-hidden>·</span>
            <span>{departmentName[doc.department_key]}</span>
            <span aria-hidden>·</span>
            <span>{doc.author.name}</span>
            <time
              className="@min-[620px]/search:hidden"
              dateTime={doc.updated_at}
            >
              {date.format(new Date(doc.updated_at))}
            </time>
          </div>
        </div>
        <span
          className={
            'shrink-0 rounded-md px-2 py-1 text-xs font-medium ' +
            statusTone[doc.status]
          }
        >
          {statuses[doc.status]}
        </span>
        <time
          className="hidden w-24 text-right text-xs text-muted-foreground tabular-nums @min-[620px]/search:block"
          dateTime={doc.updated_at}
        >
          {date.format(new Date(doc.updated_at))}
        </time>
        <ChevronRight
          size={16}
          aria-hidden
          className="hidden text-muted-foreground/60 @min-[620px]/search:block"
        />
      </Link>
    </li>
  );
}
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
    <Workspace title="통합 검색" className={searchClassNames('searchPage')}>
      <form
        className={searchClassNames('discoverySearchForm')}
        role="search"
        onKeyDown={(event) => {
          if (event.key === 'Escape') router.push('/');
        }}
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <SearchIcon size={20} />
        <input
          type="search"
          aria-label="문서 검색어"
          name="q"
          value={text}
          maxLength={200}
          placeholder="제목 또는 본문 검색"
          autoComplete="off"
          onChange={(event) => setText(event.target.value)}
        />
        <button
          aria-label="검색 닫기"
          className={searchClassNames('searchClose')}
          type="button"
          onClick={() => router.push('/')}
        >
          <span>Esc로 닫기</span>
          <X size={16} />
        </button>
        <button className={searchClassNames('searchSubmit')} type="submit">
          검색
        </button>
      </form>
      <div className={searchClassNames('discoverySearchControls')}>
        <div
          className={
            searchClassNames('searchTabs') + ' @max-[640px]/search:hidden!'
          }
          role="group"
          aria-label="검색 유형"
          onKeyDown={moveGroupFocus}
        >
          <button
            type="button"
            aria-pressed={!filters.kind}
            onClick={() => search({ kind: '' })}
          >
            전체
          </button>
          {documentKindSchema.options.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={filters.kind === kind}
              onClick={() => search({ kind })}
            >
              {kindLabels[kind]}
            </button>
          ))}
        </div>
        <div
          className={
            searchClassNames('discoverySearchFilters') +
            ' @max-[640px]/search:grid! @max-[640px]/search:grid-cols-2 @max-[640px]/search:[&>button]:min-w-0!'
          }
        >
          <FormSelect
            aria-label="검색 문서 종류"
            className="@min-[640px]/search:hidden!"
            value={filters.kind ?? ''}
            onValueChange={(kind) => search({ kind })}
          >
            <option value="">전체 종류</option>
            {documentKindSchema.options.map((kind) => (
              <option key={kind} value={kind}>
                {kindLabels[kind]}
              </option>
            ))}
          </FormSelect>
          {session.user.role === 'ADMIN' && (
            <FormSelect
              aria-label="검색 부서"
              value={filters.department_key ?? ''}
              onValueChange={(value) => search({ department_key: value })}
            >
              <option value="">전체 부서</option>
              <option value="service">서비스팀</option>
              <option value="lab">LAB팀</option>
            </FormSelect>
          )}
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

          <FormSelect
            aria-label="검색 정렬"
            value={filters.sort ?? 'updated_at:desc'}
            onValueChange={(value) => search({ sort: value })}
          >
            <option value="updated_at:desc">최근 수정순</option>
            <option value="title:asc">제목순</option>
            <option value="priority:desc">우선순위순</option>
          </FormSelect>

          <Button
            variant="outline"
            className="h-9! min-h-9! gap-1.5 aria-pressed:border-amber-300 aria-pressed:bg-amber-50 aria-pressed:text-amber-900"
            aria-pressed={filters.starred === 'true'}
            onClick={() =>
              search({ starred: filters.starred === 'true' ? '' : 'true' })
            }
          >
            <Star
              size={15}
              className={
                filters.starred === 'true'
                  ? 'fill-amber-400 text-amber-500'
                  : undefined
              }
            />{' '}
            즐겨찾기만
          </Button>
          <Button
            variant="ghost"
            className="ml-auto @max-[640px]/search:col-span-2 gap-1.5 text-muted-foreground"
            onClick={() =>
              router.push('/search?q=' + encodeURIComponent(text.trim()))
            }
          >
            <RotateCcw size={14} /> 필터 초기화
          </Button>
        </div>
      </div>
      {!parsed.success ? (
        <p role="alert">
          검색 조건이 올바르지 않습니다. 검색어는 200자 이내로 입력하고 필터를
          초기화해 주세요.
        </p>
      ) : !term ? (
        <div className={searchClassNames('searchEmpty')}>
          <span className="grid size-16 place-items-center rounded-2xl bg-primary/5 text-primary">
            <FileSearch size={30} strokeWidth={1.6} />
          </span>
          <h2>어떤 문서를 찾으세요?</h2>
          <p>제목이나 본문에 포함된 단어를 입력해 주세요.</p>
        </div>
      ) : (
        <>
          {(!query.isError || items.length > 0) && (
            <div
              role="status"
              className="mb-2 flex min-w-0 items-baseline gap-2 border-b border-border pb-3 text-sm"
            >
              <span className="truncate font-semibold">{term}</span>
              <span className="shrink-0 text-muted-foreground">
                {query.isPending
                  ? '검색 중…'
                  : (query.hasNextPage ? '불러온 결과 ' : '검색 결과 ') +
                    items.length +
                    '건'}
              </span>
              <span className="ml-auto mr-11 hidden shrink-0 text-xs text-muted-foreground @min-[620px]/search:inline">
                수정일
              </span>
            </div>
          )}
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
            <div className={searchClassNames('searchEmpty')}>
              <FileSearch size={32} />
              <h2>검색 결과가 없어요</h2>
              <p>검색어를 바꾸거나 필터를 초기화해 보세요.</p>
            </div>
          )}
          <section
            className={searchClassNames('discoveryResults')}
            aria-label="문서 검색 결과"
          >
            <ul>
              {items.map((doc) => (
                <Result key={doc.id} doc={doc} term={term} />
              ))}
            </ul>
          </section>
          {query.hasNextPage && !query.isError && (
            <Button
              variant="outline"
              className="mx-auto mt-5 flex"
              disabled={query.isFetching}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? '불러오는 중…' : '검색 결과 더 보기'}
            </Button>
          )}
        </>
      )}
      <p className={searchClassNames('discoverySearchNote')}>
        <LockKeyhole size={13} /> 내가 볼 수 있는 부서와 문서만 검색돼요.
      </p>
    </Workspace>
  );
}
