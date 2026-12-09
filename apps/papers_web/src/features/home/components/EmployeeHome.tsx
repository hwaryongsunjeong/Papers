'use client';
import { PageTitle } from '@/components/common/PageTitle';

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  FileCheck2,
  Clock3,
  Inbox,
  LayoutGrid,
  Blocks,
  FlaskConical,
  ChartNoAxesCombined,
} from 'lucide-react';
import { HomeDocumentList } from './EmployeeHomeParts';
import { HomeMiniCalendar } from './HomeMiniCalendar';
import { HomeTeamDesk } from './HomeTeamDesk';
import { HomeWorkNotes } from '@/features/work-notes/components/HomeWorkNotes';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useEnter } from '@/lib/motion/use-enter';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';

export function EmployeeHome() {
  const { documents, identity } = useDepartmentDocuments();
  const department = identity.department ?? 'service';
  const author = identity.role === 'LEAD' ? '김민서' : '이서준';
  const [profile] = useStored(
    `v8-profile-${identity.role}-${identity.department}`,
    { name: author },
  );
  const base = `/departments/${department}`;
  const docs = documents
    .filter((d) => d.department === department)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const own = docs.filter((d) => d.author === author);
  const drafts = own.filter((d) => d.status === '작성' || d.status === '반려');
  const review = docs.filter(
    (d) =>
      d.status === '검토' &&
      (d.reviewer === author || identity.role === 'LEAD'),
  );
  const approved = docs.filter((d) => d.status === '확정');
  const attention = [...own.filter((d) => d.status === '반려'), ...review];
  const next = attention[0] ?? drafts[0];
  const [stars, setStars] = useStored<string[]>('employee-home-stars', []);
  const [tab, setTab] = useState('최근 문서');
  const shown =
    tab === '최근 문서'
      ? own
      : tab === '이어서 작성'
        ? drafts
        : tab === '검토할 문서'
          ? review
          : docs.filter((d) => stars.includes(d.id));
  const root = useRef<HTMLDivElement>(null);
  useEnter(root, { y: 8, duration: 0.4 });
  const tools = [
    {
      title: '템플릿',
      description: '팀의 문서 양식',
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
        department === 'lab' ? '바둑이 모델 비교' : '학습 기록과 보고서',
      href: department === 'lab' ? '/ai-lab' : '/dashboard/learning',
      icon: department === 'lab' ? FlaskConical : ChartNoAxesCombined,
    },
  ];
  return (
    <div
      ref={root}
      data-workspace
      data-employee-home
      className="@container/home flex min-h-[calc(100dvh-96px)] w-full max-w-[1200px] self-center min-w-0 flex-col gap-4"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <PageTitle className="mx-0 mt-4 mb-6 text-4xl font-bold tracking-tight">
          {profile.name || author}님, 오늘도 반가워요!
        </PageTitle>
      </header>
      <div className="grid flex-1 gap-5 @min-[1000px]/home:grid-cols-[minmax(0,1fr)_300px] @min-[1150px]/home:grid-cols-[minmax(0,1fr)_340px]">
        <div className="@container/desks flex min-w-0 flex-col gap-4">
          <section className="relative isolate grid overflow-hidden rounded-xl bg-[#f3f4f6] @min-[600px]/desks:grid-cols-[minmax(0,1fr)_220px]">
            <Image
              src="/images/templates-banner.webp"
              alt=""
              loading="eager"
              fill
              sizes="1000px"
              className="pointer-events-none -z-10 object-cover opacity-[.08]"
            />
            <div className="p-5 flex flex-col justify-between ">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-muted-foreground mb-2">
                  오늘의 업무 브리핑
                </span>
                <h2 className="my-0 text-xl font-semibold tracking-tight">
                  {attention.length
                    ? `확인이 필요한 문서 ${attention.length}건이 있어요`
                    : drafts.length
                      ? '기록하던 업무를 이어가 볼까요?'
                      : '팀의 새로운 소식을 확인해 보세요'}
                </h2>
                <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
                  {next
                    ? `${next.title} · ${next.status === '반려' ? '반려 사유를 확인하고 내용을 보완해 주세요.' : next.status === '검토' ? '본문을 확인하고 검토 의견을 남겨 주세요.' : '마지막으로 저장한 내용부터 이어서 작성하세요.'}`
                    : '확정된 문서와 동료들의 최근 업무 기록을 한곳에 모았어요.'}
                </p>
              </div>
              <Link
                href={
                  next
                    ? `/documents/${next.id}${next.status === '작성' || next.status === '반려' ? '/edit' : ''}`
                    : `${base}/board`
                }
                className="inline-flex items-center gap-2 text-xs font-semibold text-foreground"
              >
                {next ? '문서 확인하기' : '팀 문서 살펴보기'}
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3 bg-[#f4dfd6] p-5 @min-[600px]/desks:grid-cols-1 @min-[600px]/desks:gap-2">
              {[
                { icon: Clock3, label: '이어서 작성', count: drafts.length },
                { icon: Inbox, label: '검토할 문서', count: review.length },
                {
                  icon: FileCheck2,
                  label: '팀 확정 문서',
                  count: approved.length,
                },
              ].map(({ icon: IconComponent, label, count }) => {
                return (
                  <div
                    key={label}
                    className="flex min-w-0 flex-wrap items-center gap-2.5"
                  >
                    <IconComponent
                      size={16}
                      className="hidden shrink-0 text-[#6e7a86] sm:block"
                    />
                    <span className="flex-1 text-xs text-[#5e6872]">
                      {label}
                    </span>
                    <strong className="text-xl font-semibold tabular-nums">
                      {count}
                    </strong>
                  </div>
                );
              })}
            </div>
          </section>
          <div
            className="grid flex-1 gap-5 border-t border-border/70 pt-5 @min-[680px]/desks:grid-cols-2"
            data-home-desks
          >
            <section className="flex min-h-56 min-w-0 flex-1 flex-col">
              <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 text-base font-semibold">내 업무 데스크</h2>
              </header>
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="mb-3 h-auto gap-0.5 bg-muted/70 p-1">
                  {['최근 문서', '이어서 작성', '검토할 문서', '즐겨찾기'].map(
                    (t) => (
                      <TabsTrigger key={t} value={t} className="px-2 text-xs">
                        {t}
                      </TabsTrigger>
                    ),
                  )}
                </TabsList>
              </Tabs>
              <div className="flex-1 rounded-xl bg-[#fafafa] px-4 py-1">
                <HomeDocumentList
                  items={shown}
                  empty={
                    tab === '이어서 작성'
                      ? '작성 중인 문서가 없어요. 아래에서 팀의 최신 확정 문서를 확인하세요.'
                      : tab === '검토할 문서'
                        ? '현재 나에게 배정된 검토 문서가 없어요.'
                        : '문서의 별을 눌러 자주 보는 문서를 모아보세요.'
                  }
                  stars={stars}
                  setStars={setStars}
                />
              </div>
            </section>
            <HomeTeamDesk documents={docs} stars={stars} setStars={setStars} />
          </div>
        </div>
        <aside className="grid min-w-0 content-start gap-5 @min-[600px]/home:@max-[1000px]/home:grid-cols-2">
          <HomeMiniCalendar />
          <section className="flex-1 rounded-xl bg-[#f7f7f9] p-5">
            <h2 className="m-0 mb-3 text-base font-semibold">우리 팀 작업실</h2>
            <div className="space-y-2">
              {tools.map(({ title, description, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 rounded-lg py-2 text-foreground"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white">
                    <Icon size={17} className="text-[#72727e]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-xs font-medium">
                      {title}
                    </strong>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {description}
                    </span>
                  </span>
                  <ArrowUpRight size={13} />
                </Link>
              ))}
            </div>
          </section>
          <Link
            href="/me"
            className="mt-auto flex items-center justify-between px-1 py-2 text-xs text-muted-foreground"
          >
            내 프로필과 연락처 관리
            <ArrowUpRight size={13} />
          </Link>
        </aside>
      </div>
      <HomeWorkNotes identity={identity} />
    </div>
  );
}
