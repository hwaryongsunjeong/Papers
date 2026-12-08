'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Search,
  CheckCheck,
  MessageSquare,
  LayoutGrid,
  Blocks,
  FlaskConical,
  ChartNoAxesCombined,
  CircleAlert,
  FilePenLine,
  ScanEye,
  FileCheck2,
  Undo2,
} from 'lucide-react';
import { Tile, HomeDocumentList } from './EmployeeHomeParts';
import { HomeMiniCalendar } from './HomeMiniCalendar';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useEnter } from '@/lib/motion/use-enter';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';

const stages = [
  {
    name: '작성',
    label: '작성 중인 문서',
    icon: FilePenLine,
    color: '#7a1f2e',
    background: '#f6e7ea',
  },
  {
    name: '검토',
    label: '검토를 기다려요',
    icon: ScanEye,
    color: '#5273a4',
    background: '#edf2fa',
  },
  {
    name: '반려',
    label: '수정이 필요해요',
    icon: Undo2,
    color: '#b67a36',
    background: '#fcf3e5',
  },
  {
    name: '확정',
    label: '확정된 문서',
    icon: FileCheck2,
    color: '#48836d',
    background: '#edf6f1',
  },
];
export function EmployeeHome() {
  const { documents, identity } = useDepartmentDocuments();
  const department = identity.department ?? 'service',
    name = identity.role === 'LEAD' ? '김민서' : '이서준',
    base = `/departments/${department}`;
  const docs = documents
    .filter((d) => d.department === department)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const own = docs.filter((d) => d.author === name);
  const [stars, setStars] = useStored<string[]>('employee-home-stars', []);
  const [tab, setTab] = useState('최근 문서');
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 8, duration: 0.4 });
  const shown =
    tab === '즐겨찾기'
      ? docs.filter((d) => stars.includes(d.id))
      : tab === '검토 대기'
        ? docs.filter((d) => d.status === '검토')
        : docs;
  const attention = docs
    .filter(
      (d) =>
        (d.status === '반려' && d.author === name) ||
        (identity.role === 'LEAD' && d.status === '검토'),
    )
    .slice(0, 2);
  const conversations = docs
    .flatMap((d) =>
      (d.comments ?? [])
        .filter(
          (c) =>
            c.author !== name && (d.author === name || d.cc?.includes(name)),
        )
        .map((c) => ({ d, c })),
    )
    .slice(-2)
    .reverse();
  const tools = [
    {
      title: '템플릿',
      description: '우리 팀의 문서 양식',
      href: `${base}/documents/templates`,
      icon: LayoutGrid,
    },
    {
      title: '블록',
      description: '자주 쓰는 문서 구성',
      href: `${base}/documents/blocks`,
      icon: Blocks,
    },
    {
      title: department === 'lab' ? 'AI LAB' : '학습 로그',
      description:
        department === 'lab' ? '바둑이 후보 모델 비교' : '학습 기록과 보고서',
      href: department === 'lab' ? '/ai-lab' : '/dashboard/learning',
      icon: department === 'lab' ? FlaskConical : ChartNoAxesCombined,
    },
  ];
  return (
    <div
      ref={root}
      data-workspace
      data-employee-home
      data-view="직원 홈"
      className="flex w-full min-w-0 flex-col gap-3"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-medium tracking-[.12em] text-muted-foreground">
            {department === 'service' ? 'SERVICE TEAM' : 'LAB TEAM'} / OVERVIEW
          </p>
          <h1 className="m-0 text-[25px] leading-tight font-semibold tracking-tight">
            좋은 하루예요, {name}님<span className="ml-2 text-primary">.</span>
          </h1>
        </div>
        <form
          action="/search"
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-border px-3 sm:w-60"
        >
          <Search size={14} className="shrink-0 text-muted-foreground" />
          <input
            name="q"
            aria-label="홈 문서 검색"
            placeholder="필요한 문서를 찾아보세요"
            className="w-full min-w-0 border-0 bg-transparent text-[11px] outline-none"
          />
          <button
            aria-label="문서 검색"
            className="grid size-6 shrink-0 place-items-center border-0 bg-muted p-0 text-muted-foreground"
          >
            <ArrowUpRight size={13} />
          </button>
        </form>
      </header>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stages.map(({ name: stage, label, icon: Icon, color, background }) => (
          <Link
            href={`${base}/board`}
            key={stage}
            className="relative flex min-w-0 items-center justify-between gap-3 overflow-hidden rounded-xl border border-border/80 p-4 text-foreground transition-colors hover:bg-muted/40"
          >
            <div>
              <span className="text-[11px] text-muted-foreground">{label}</span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <strong className="text-[28px] leading-none font-semibold tracking-tight">
                  {own
                    .filter((d) => d.status === stage)
                    .length.toString()
                    .padStart(2, '0')}
                </strong>
                <span className="text-[10px] text-muted-foreground">건</span>
              </div>
            </div>
            <span
              style={{ color, background }}
              className="grid size-9 shrink-0 place-items-center rounded-xl"
            >
              <Icon size={17} strokeWidth={1.6} />
            </span>
            <span
              className="absolute inset-x-4 bottom-0 h-0.5 rounded-full opacity-55"
              style={{ background: color }}
            />
          </Link>
        ))}
      </div>
      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0 rounded-xl border border-border/80 p-4">
          <header className="mb-3 flex items-center justify-between gap-2">
            <h2 className="m-0 text-[14px] font-semibold">문서 보관함</h2>
            <Link
              href={`${base}/board`}
              className="flex items-center gap-1 text-[10px] text-muted-foreground"
            >
              칸반으로 이동 <ArrowUpRight size={13} />
            </Link>
          </header>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-1 h-8 bg-muted/70 p-0.5">
              {['최근 문서', '즐겨찾기', '검토 대기'].map((item) => (
                <TabsTrigger
                  key={item}
                  value={item}
                  className="px-3 text-[12px]"
                >
                  {item}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <HomeDocumentList
            items={shown}
            empty="아직 이곳에 모인 문서가 없어요."
            stars={stars}
            setStars={setStars}
          />
          <footer className="mt-2 flex items-center justify-between border-t border-border/60 pt-3 text-[10px] text-muted-foreground">
            <span>
              {tab} {shown.length}개
            </span>
            <span>최근 수정 순</span>
          </footer>
        </section>
        <HomeMiniCalendar />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Tile title="지금 확인할 일" href={`${base}/board`}>
          {attention.length ? (
            <div className="space-y-2">
              {attention.map((d) => (
                <Link
                  href={`/documents/${d.id}`}
                  key={d.id}
                  className="flex items-start gap-2 rounded-lg bg-orange-50/70 p-2.5 text-foreground"
                >
                  <CircleAlert
                    size={14}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />
                  <div className="min-w-0">
                    <span className="block truncate text-[11px] font-medium">
                      {d.title}
                    </span>
                    <span className="mt-1 line-clamp-1 block text-[10px] text-muted-foreground">
                      {d.reason || '검토를 기다리고 있어요.'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-3 py-3 text-[11px] text-muted-foreground">
              <CheckCheck size={22} className="text-emerald-600" />
              급한 요청을 모두 확인했어요.
            </div>
          )}
        </Tile>
        <Tile title="최근 대화">
          {conversations.length ? (
            conversations.map(({ d, c }) => (
              <Link
                href={`/documents/${d.id}#comment-${c.id}`}
                key={c.id}
                className="mb-2 flex items-start gap-2 text-foreground"
              >
                <MessageSquare
                  size={14}
                  className="mt-1 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0">
                  <span className="block truncate text-[11px]">{c.text}</span>
                  <span className="mt-1 block truncate text-[10px] text-muted-foreground">
                    {c.author} · {d.title}
                  </span>
                </div>
              </Link>
            ))
          ) : (
            <p className="py-3 text-[11px] text-muted-foreground">
              새 코멘트와 답글이 여기에 도착해요.
            </p>
          )}
        </Tile>
        <Tile title="우리 팀 작업실">
          <div className="space-y-1.5">
            {tools.map(({ title, description, href, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-2.5 rounded-lg px-1 py-1 text-foreground hover:bg-muted"
              >
                <Icon size={15} className="shrink-0 text-muted-foreground" />
                <strong className="text-[11px] font-medium">{title}</strong>
                <span className="ml-auto hidden text-[10px] text-muted-foreground min-[1500px]:inline">
                  {description}
                </span>
                <ArrowUpRight
                  size={12}
                  className="ml-auto shrink-0 text-muted-foreground min-[1500px]:ml-0"
                />
              </Link>
            ))}
          </div>
        </Tile>
      </div>
    </div>
  );
}
