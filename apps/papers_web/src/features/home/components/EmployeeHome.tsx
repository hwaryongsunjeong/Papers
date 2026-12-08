'use client';
import Link from 'next/link';
import { useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  FileText,
  Star,
  Search,
  ArrowRight,
  Plus,
  Sparkles,
  MessageSquare,
  Clock3,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useEnter } from '@/lib/motion/use-enter';
import { educationTemplates } from '@/features/catalog/utils/educationSeed';
import type { DepartmentDocument } from '@/features/department/schemas/board';

function Tile({
  title,
  subtitle,
  children,
  className = '',
  href,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  href?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-border/70 bg-white p-6 ${className}`}
    >
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            aria-label={`${title} 더 보기`}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowUpRight size={18} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
export function EmployeeHome() {
  const { documents, identity } = useDepartmentDocuments();
  const department = identity.department ?? 'service';
  const name = identity.role === 'LEAD' ? '김민서' : '이서준';
  const base = `/departments/${department}`;
  const docs = documents
    .filter((d) => d.department === department)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const own = docs.filter((d) => d.author === name);
  const [stars, setStars] = useStored<string[]>('employee-home-stars', []);
  const [query, setQuery] = useState('');
  const container = useRef<HTMLDivElement>(null);
  useEnter(container, { y: 12, duration: 0.45 });
  const rows = (items: DepartmentDocument[], empty: string) =>
    items.length ? (
      <div className="space-y-1">
        {items.slice(0, 3).map((d) => (
          <div
            key={d.id}
            className="group flex items-center gap-3 rounded-xl py-3"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
              <FileText size={17} />
            </span>
            <Link href={`/documents/${d.id}`} className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium group-hover:underline">
                {d.title}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {d.author} · {d.status}
              </span>
            </Link>
            <button
              aria-label={`${d.title} 즐겨찾기`}
              aria-pressed={stars.includes(d.id)}
              onClick={() =>
                setStars((current) =>
                  current.includes(d.id)
                    ? current.filter((id) => id !== d.id)
                    : [...current, d.id],
                )
              }
              className="shrink-0 border-0 bg-transparent p-1 text-muted-foreground"
            >
              <Star
                size={15}
                className={
                  stars.includes(d.id) ? 'fill-amber-300 text-amber-500' : ''
                }
              />
            </button>
          </div>
        ))}
      </div>
    ) : (
      <p className="py-5 text-sm leading-6 text-muted-foreground">{empty}</p>
    );
  const conversations = docs
    .flatMap((d) =>
      (d.comments ?? [])
        .filter(
          (c) =>
            c.author !== name && (d.author === name || d.cc?.includes(name)),
        )
        .map((c) => ({ d, c })),
    )
    .slice(-3)
    .reverse();
  return (
    <div
      ref={container}
      className="mx-auto w-full max-w-[1600px] space-y-7 pb-6"
      data-employee-home
    >
      <header className="flex flex-wrap items-end justify-between gap-4 pt-3">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-[.18em] text-muted-foreground">
            YOUR DAILY POST
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            좋은 하루예요, {name}님
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            오늘의 문서와 대화, 필요한 일부터 차근차근.
          </p>
        </div>
        <Link
          href={`${base}/documents/templates`}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white"
        >
          <Plus size={16} />
          문서 작성
        </Link>
      </header>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
        <section className="relative overflow-hidden rounded-2xl bg-[#242936] p-7 text-white md:col-span-2 xl:col-span-8">
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs tracking-widest text-white/60">
                MY WORKSPACE
              </span>
              <Link
                href={`${base}/board`}
                className="flex items-center gap-1 text-xs text-white/70"
              >
                {department === 'service' ? '서비스팀' : 'LAB팀'} 칸반{' '}
                <ArrowUpRight size={15} />
              </Link>
            </div>
            <h2 className="mt-5 text-2xl font-medium">
              오늘도 한 장씩, 앞으로.
            </h2>
            <p className="mt-2 text-sm text-white/60">
              내 문서의 흐름을 한눈에 살펴보세요.
            </p>
            <div className="mt-8 grid grid-cols-4 gap-3">
              {['작성', '검토', '반려', '확정'].map((stage, i) => (
                <Link
                  href={`${base}/board`}
                  key={stage}
                  className="border-l border-white/20 pl-4"
                >
                  <span className="text-xs text-white/60">{stage}</span>
                  <strong
                    className={`mt-2 block text-3xl font-medium ${i === 2 ? 'text-orange-200' : ''}`}
                  >
                    {own.filter((d) => d.status === stage).length}
                    <span className="ml-1 text-xs font-normal text-white/40">
                      건
                    </span>
                  </strong>
                </Link>
              ))}
            </div>
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute -right-14 -top-20 size-72 rounded-full border-[35px] border-white/[.025]"
          />
        </section>
        <Tile
          title="수정이 필요한 문서"
          subtitle="반려 사유를 확인하고 다시 시작해요"
          className="bg-orange-50/50! xl:col-span-4"
          href={`${base}/board`}
        >
          {own.filter((d) => d.status === '반려').length ? (
            own
              .filter((d) => d.status === '반려')
              .slice(0, 2)
              .map((d) => (
                <Link
                  key={d.id}
                  href={`/documents/${d.id}`}
                  className="mb-3 block rounded-xl bg-white/80 p-4"
                >
                  <strong className="text-sm">{d.title}</strong>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-orange-800">
                    {d.reason}
                  </p>
                </Link>
              ))
          ) : (
            <div className="py-7">
              <Sparkles size={25} className="mb-4 text-orange-400" />
              <p className="text-sm">수정 요청이 없어요.</p>
              <p className="mt-2 text-xs text-muted-foreground">
                차분히 다음 문서를 준비해 보세요.
              </p>
            </div>
          )}
        </Tile>
        <Tile
          title="이어서 작성하기"
          subtitle="최근 편집한 내 문서"
          className="xl:col-span-7"
          href={`${base}/board`}
        >
          {rows(
            own.filter((d) => ['작성', '반려'].includes(d.status)),
            '아직 작성 중인 문서가 없어요.',
          )}
        </Tile>
        <Tile
          title="새 코멘트 · 답글"
          subtitle="내 문서와 참여한 대화의 최근 소식"
          className="xl:col-span-5"
        >
          {conversations.length ? (
            conversations.map(({ d, c }) => (
              <Link
                href={`/documents/${d.id}#comment-${c.id}`}
                key={c.id}
                className="mb-4 flex gap-3"
              >
                <MessageSquare
                  size={17}
                  className="mt-1 shrink-0 text-slate-400"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm">{c.text}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {c.author} · {d.title}
                  </p>
                </div>
              </Link>
            ))
          ) : (
            <p className="py-6 text-sm text-muted-foreground">
              새로운 대화가 생기면 여기서 이어가세요.
            </p>
          )}
        </Tile>
        <Tile
          title="검토 진행 상황"
          className="xl:col-span-4"
          href={`${base}/board`}
        >
          {rows(
            own.filter((d) => d.status === '검토'),
            '검토를 기다리는 문서가 없어요.',
          )}
        </Tile>
        <Tile
          title="최근 확정 문서"
          className="xl:col-span-4"
          href={`${base}/board`}
        >
          {rows(
            docs.filter((d) => d.status === '확정'),
            '확정된 문서가 아직 없어요.',
          )}
        </Tile>
        <Tile
          title="즐겨찾는 문서"
          subtitle="문서 옆 별을 눌러 모아두세요"
          className="xl:col-span-4"
        >
          {rows(
            docs.filter((d) => stars.includes(d.id)),
            '자주 찾는 문서를 여기에 모아보세요.',
          )}
        </Tile>
        <Tile
          title="자주 쓰는 양식"
          className="xl:col-span-5"
          href={`${base}/documents/templates`}
        >
          <div className="grid grid-cols-2 gap-2">
            {educationTemplates
              .filter((t) => t.scope === '공통')
              .slice(0, 4)
              .map((t) => (
                <Link
                  key={t.id}
                  href={`${base}/documents/templates?template=${t.id}`}
                  className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs hover:bg-slate-100"
                >
                  <FileText size={15} className="shrink-0 text-slate-400" />
                  {t.name}
                </Link>
              ))}
          </div>
        </Tile>
        <Tile
          title={
            department === 'service'
              ? '학습 로그 · 보고서'
              : 'AI LAB · 평가 결과'
          }
          subtitle="우리 부서의 전용 작업 공간"
          className="xl:col-span-3"
        >
          <Clock3 size={24} className="mb-4 text-teal-600" />
          <p className="text-sm leading-6 text-muted-foreground">
            {department === 'service'
              ? '학습 기록을 살펴보고 보고서를 준비하세요.'
              : '같은 질문으로 후보 모델을 비교해 보세요.'}
          </p>
          <Link
            href={department === 'service' ? '/dashboard/learning' : '/ai-lab'}
            className="mt-4 inline-flex items-center gap-2 text-sm font-medium"
          >
            작업 공간 열기 <ArrowRight size={15} />
          </Link>
        </Tile>
        <Tile
          title="오목이에게 문서 찾기"
          subtitle="내가 볼 수 있는 문서 안에서 찾아요"
          className="bg-slate-50! xl:col-span-4"
        >
          <form action="/search" className="space-y-4">
            <label className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-3">
              <Search size={16} className="text-muted-foreground" />
              <input
                name="q"
                aria-label="문서 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="어떤 문서를 찾고 있나요?"
                className="w-full min-w-0 border-0 bg-transparent text-sm outline-none"
              />
            </label>
            <Button type="submit" variant="outline" className="w-full">
              문서 검색 <ArrowUpRight size={15} />
            </Button>
          </form>
        </Tile>
      </div>
    </div>
  );
}
