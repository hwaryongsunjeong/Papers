'use client';
import Link from 'next/link';
import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ChartColumn,
  ArrowUpRight,
} from 'lucide-react';
import { Button, OptionSelect } from '@/components/ui';
import { stages, kindLabels, type DepartmentDocument } from '../schemas/board';

const colors = {
  작성: 'bg-slate-100 text-slate-700',
  검토: 'bg-amber-50 text-amber-800',
  확정: 'bg-emerald-50 text-emerald-800',
  반려: 'bg-rose-50 text-rose-800',
};
const date = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  year: 'numeric',
});
const size = 20;
export function DepartmentDocumentList({
  documents,
  filters,
}: {
  documents: DepartmentDocument[];
  filters: string;
}) {
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('updated');
  const [cursor, setCursor] = useState({ filters, page: 1 });
  const page = cursor.filters === filters ? cursor.page : 1;
  const setPage = (next: number) => setCursor({ filters, page: next });
  const rows = documents.filter((d) => status === 'all' || d.status === status);
  if (sort === 'title')
    rows.sort((a, b) =>
      a.title.localeCompare(b.title, 'ko', { numeric: true }),
    );
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const grid =
    'grid-cols-[minmax(0,1fr)_64px] items-center gap-3 px-4 md:grid-cols-[minmax(0,1fr)_8rem_4rem_6rem_7rem_1rem] md:px-5';
  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span aria-live="polite" className="mr-auto text-sm font-semibold">
          문서 {rows.length.toLocaleString('ko-KR')}건
        </span>
        <OptionSelect
          label="문서 상태"
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(1);
          }}
          options={[
            { value: 'all', label: '모든 상태' },
            ...stages.map((value) => ({ value, label: value })),
          ]}
        />
        <OptionSelect
          label="목록 정렬"
          value={sort}
          onChange={(s) => {
            setSort(s);
            setPage(1);
          }}
          options={[
            { value: 'updated', label: '최근 변경순' },
            { value: 'title', label: '제목순' },
          ]}
        />
      </div>
      <div className="min-h-0 max-h-[65dvh] overflow-auto rounded-xl border border-solid border-border bg-background">
        <div
          aria-hidden
          className={
            grid +
            ' sticky top-0 z-10 hidden bg-muted py-3 text-xs font-medium text-muted-foreground md:grid'
          }
        >
          <span>문서 제목</span>
          <span>종류</span>
          <span>상태</span>
          <span>작성자</span>
          <span>최근 변경</span>
        </div>
        {rows.slice((current - 1) * size, current * size).map((d) => {
          const Icon = d.kind === 'general' ? FileText : ChartColumn;
          const when = Number.isNaN(Date.parse(d.updatedAt))
            ? d.updatedAt
            : date.format(new Date(d.updatedAt));
          return (
            <Link
              key={d.id}
              href={'/documents/' + d.id}
              className={
                grid +
                ' grid group border-0 border-b border-solid border-border/60 py-3 text-sm text-foreground no-underline last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary'
              }
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:text-primary">
                  <Icon size={16} />
                </span>
                <span className="grid min-w-0 gap-1">
                  <span className="truncate font-medium" title={d.title}>
                    {d.title}
                  </span>
                  <span className="truncate text-xs text-muted-foreground md:hidden">
                    {kindLabels[d.kind]} · {d.author} · {when}
                  </span>
                </span>
              </span>
              <span className="hidden text-xs text-muted-foreground md:block">
                {kindLabels[d.kind]}
              </span>
              <span
                className={
                  'w-fit rounded-full px-2.5 py-1 text-xs font-medium ' +
                  colors[d.status]
                }
              >
                {d.status}
              </span>
              <span className="hidden truncate md:block">{d.author}</span>
              <time
                dateTime={d.updatedAt}
                className="hidden text-xs text-muted-foreground tabular-nums md:block"
              >
                {when}
              </time>
              <ArrowUpRight
                size={15}
                className="hidden text-muted-foreground group-hover:text-primary md:block"
              />
            </Link>
          );
        })}
        {!rows.length && (
          <div
            role="status"
            className="px-4 py-14 text-center text-sm text-muted-foreground"
          >
            조건에 맞는 문서가 없어요. 검색어나 필터를 변경해 보세요.
          </div>
        )}
      </div>
      {pages > 1 && (
        <nav
          aria-label="문서 페이지"
          className="flex items-center justify-end gap-3"
        >
          <Button
            variant="outline"
            aria-label="이전 페이지"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={15} />
          </Button>
          <span className="text-sm tabular-nums">
            {current} / {pages}
          </span>
          <Button
            variant="outline"
            aria-label="다음 페이지"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={15} />
          </Button>
        </nav>
      )}
    </div>
  );
}
