'use client';
import Link from 'next/link';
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
import { HomeTeamActivity } from './HomeTeamActivity';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useEnter } from '@/lib/motion/use-enter';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { kindLabels } from '@/features/department/schemas/board';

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
      ? docs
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
      className="flex min-h-[calc(100dvh-96px)] w-full max-w-[1440px] self-center min-w-0 flex-col gap-4"
    >
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 text-[11px] text-muted-foreground">
            {department === 'lab' ? 'LAB팀' : '서비스팀'}의 업무 공간
          </p>
          <h1 className="m-0 text-[27px] font-semibold tracking-tight">
            {profile.name || author}님, 오늘도 반가워요
            <span className="text-primary">.</span>
          </h1>
        </div>
        <span className="text-[12px] text-muted-foreground">
          {new Date().toLocaleDateString('ko-KR', {
            month: 'long',
            day: 'numeric',
            weekday: 'long',
          })}
        </span>
      </header>
      <div className="grid flex-1 gap-5 xl:grid-cols-[minmax(0,1fr)_300px] min-[1700px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="grid overflow-hidden rounded-xl bg-[#f3f4f6] md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="p-5 min-[1600px]:p-6">
              <span className="text-[11px] font-medium text-muted-foreground">
                오늘의 업무 브리핑
              </span>
              <h2 className="my-2 text-[20px] font-semibold tracking-tight">
                {attention.length
                  ? `확인이 필요한 문서 ${attention.length}건이 있어요`
                  : drafts.length
                    ? '기록하던 업무를 이어가 볼까요?'
                    : '팀의 새로운 소식을 확인해 보세요'}
              </h2>
              <p className="mb-4 text-[12px] leading-relaxed text-muted-foreground">
                {next
                  ? `${next.title} · ${next.status === '반려' ? '반려 사유를 확인하고 내용을 보완해 주세요.' : next.status === '검토' ? '본문을 확인하고 검토 의견을 남겨 주세요.' : '마지막으로 저장한 내용부터 이어서 작성하세요.'}`
                  : '확정된 문서와 동료들의 최근 업무 기록을 한곳에 모았어요.'}
              </p>
              <Link
                href={
                  next
                    ? `/documents/${next.id}${next.status === '작성' || next.status === '반려' ? '/edit' : ''}`
                    : `${base}/board`
                }
                className="inline-flex items-center gap-2 text-[12px] font-semibold text-foreground"
              >
                {next ? '문서 확인하기' : '팀 문서 살펴보기'}
                <ArrowRight size={14} />
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-3 bg-[#e9edf0] p-5 md:grid-cols-1 md:gap-2 md:py-5">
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
                  <div key={label} className="flex items-center gap-2.5">
                    <IconComponent
                      size={16}
                      className="hidden shrink-0 text-[#6e7a86] sm:block"
                    />
                    <span className="flex-1 text-[11px] text-[#5e6872]">
                      {label}
                    </span>
                    <strong className="text-[20px] font-semibold tabular-nums">
                      {count}
                    </strong>
                  </div>
                );
              })}
            </div>
          </section>
          <section className="flex min-h-56 flex-1 flex-col">
            <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-[15px] font-semibold">내 업무 데스크</h2>
              <Link
                href={`${base}/board`}
                className="flex items-center gap-1 text-[11px] text-muted-foreground"
              >
                칸반 보드
                <ArrowUpRight size={13} />
              </Link>
            </header>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="mb-3 h-8 bg-muted/70 p-0.5">
                {['최근 문서', '이어서 작성', '검토할 문서', '즐겨찾기'].map(
                  (t) => (
                    <TabsTrigger key={t} value={t} className="px-3 text-[12px]">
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
          <section>
            <header className="mb-3 flex items-center justify-between">
              <h2 className="m-0 text-[15px] font-semibold">
                팀에서 확정한 문서
              </h2>
              <span className="text-[11px] text-muted-foreground">
                최근 수정 순
              </span>
            </header>
            <div
              className={`grid gap-3 ${approved.length < 3 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}
            >
              {approved.slice(0, 3).map((d) => (
                <Link
                  key={d.id}
                  href={`/documents/${d.id}`}
                  className="group flex min-h-32 flex-col rounded-xl bg-[#f3f6f5] p-4 text-foreground transition-colors hover:bg-[#eaf0ed]"
                >
                  <span className="text-[10px] text-[#678171]">
                    {kindLabels[d.kind]}
                  </span>
                  <h3 className="my-2 line-clamp-2 text-[13px] font-semibold">
                    {d.title}
                  </h3>
                  <span className="mt-auto flex items-center justify-between pt-2 text-[10px] text-muted-foreground">
                    {d.author} · {d.updatedAt.slice(5, 10).replace('-', '.')}
                    <ArrowUpRight size={13} />
                  </span>
                </Link>
              ))}
              {!approved.length && (
                <p className="col-span-full rounded-xl bg-muted/50 p-5 text-[12px] text-muted-foreground">
                  팀의 문서가 확정되면 이곳에서 바로 열어볼 수 있어요.
                </p>
              )}
            </div>
          </section>
          <HomeTeamActivity documents={docs} />
        </div>
        <aside className="flex min-w-0 flex-col gap-5">
          <HomeMiniCalendar />
          <section className="rounded-xl bg-[#f7f7f9] p-5">
            <h2 className="m-0 mb-3 text-[14px] font-semibold">
              우리 팀 작업실
            </h2>
            <div className="space-y-2">
              {tools.map(({ title, description, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-3 rounded-lg py-2 text-foreground transition-transform hover:translate-x-1"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white">
                    <Icon size={17} className="text-[#72727e]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-[12px] font-medium">
                      {title}
                    </strong>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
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
            className="mt-auto flex items-center justify-between px-1 py-2 text-[11px] text-muted-foreground"
          >
            내 프로필과 연락처 관리
            <ArrowUpRight size={13} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
