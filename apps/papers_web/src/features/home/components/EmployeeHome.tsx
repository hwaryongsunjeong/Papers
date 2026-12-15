'use client';
import { pageLayouts } from '@/components/common/pageLayouts';

import Link from 'next/link';
import { useRef, useState } from 'react';
import {
  ArrowUpRight,
  LayoutGrid,
  Blocks,
  FlaskConical,
  ChartNoAxesCombined,
} from 'lucide-react';
import { HomeDocumentList } from './EmployeeHomeParts';
import { HomeOmokBriefing } from './HomeOmokBriefing';
import { HomeDepartmentStatus } from './HomeDepartmentStatus';
import { HomeTeamDesk } from './HomeTeamDesk';
import { HomeWorkNotes } from '@/features/work-notes/components/HomeWorkNotes';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { useStored } from '@/features/workspace/hooks/useStored';
import { departmentName } from '@/features/department/utils/identity';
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
  const name = profile.name || author;
  const todayLabel = new Date().toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  const base = `/departments/${department}`;
  const docs = documents
    .filter((d) => d.department === department)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const own = docs.filter((d) => d.author === author);
  const drafts = own.filter((d) => d.status === '작성' || d.status === '반려');
  const [stars, setStars] = useStored<string[]>('employee-home-stars', []);
  const [tab, setTab] = useState('최근 문서');
  const shown =
    tab === '최근 문서'
      ? own
      : tab === '이어서 작성'
        ? drafts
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
      title: department === 'lab' ? 'AI LAB' : '로그',
      description:
        department === 'lab' ? '바둑이 모델 비교' : '학생·강좌 학습 기록',
      href: department === 'lab' ? '/ai-lab' : `${base}/learning-logs/students`,
      icon: department === 'lab' ? FlaskConical : ChartNoAxesCombined,
    },
  ];
  return (
    <div
      ref={root}
      data-workspace
      data-employee-home
      className={pageLayouts.employeeHome}
    >
      <div className="mt-4 mb-2 flex flex-col gap-2.5">
        <span className="text-sm font-medium text-muted-foreground">
          {todayLabel}
        </span>
        <h1 className="m-0 text-4xl leading-[1.15] font-bold tracking-tight text-balance break-keep sm:text-5xl">
          {departmentName[department]} 오늘의 업무
        </h1>
      </div>
      {/* 1행: 오목이 배너 · 바로가기(같은 높이), 2행: 업무 데스크 · 부서 업무 현황 */}
      <div className={pageLayouts.homeColumns}>
        <div className="@container/desks min-w-0">
          <HomeOmokBriefing name={name} />
        </div>
        <section
          aria-labelledby="home-shortcuts-title"
          className="flex min-w-0 flex-col rounded-xl bg-[#f7f7f9] p-5"
        >
          <h2
            id="home-shortcuts-title"
            className="m-0 mb-2 text-base font-semibold"
          >
            바로가기
          </h2>
          <div className="flex flex-1 flex-col justify-around">
            {tools.map(({ title, description, href, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-lg py-1.5 text-foreground"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white">
                  <Icon size={17} className="text-[#72727e]" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-xs font-medium">{title}</strong>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {description}
                  </span>
                </span>
                <ArrowUpRight size={13} />
              </Link>
            ))}
          </div>
        </section>
        <div className="@container/desks flex min-w-0 flex-col">
          <div className={pageLayouts.homeDesks} data-home-desks>
            <section className="flex min-h-56 min-w-0 flex-col">
              <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="m-0 text-base font-semibold">내 업무 데스크</h2>
                <Tabs value={tab} onValueChange={setTab}>
                  <TabsList className="h-auto gap-0.5 bg-muted/70 p-1">
                    {['최근 문서', '이어서 작성', '즐겨찾기'].map((t) => (
                      <TabsTrigger key={t} value={t} className="px-2 text-xs">
                        {t}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </header>
              <div className="min-h-56 flex-1 rounded-xl bg-[#fafafa] px-4 py-1">
                <HomeDocumentList
                  items={shown}
                  empty={
                    tab === '이어서 작성'
                      ? '작성 중인 문서가 없어요. 아래에서 팀의 최신 확정 문서를 확인하세요.'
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
        <HomeDepartmentStatus department={department} documents={docs} />
      </div>
      <HomeWorkNotes identity={identity} />
    </div>
  );
}
