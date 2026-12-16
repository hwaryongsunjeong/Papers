'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { getReportSummary, homeKey } from '../api/home-v2';
import { Button } from '@/components/ui';
import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileCheck2,
  FlaskConical,
  Layers3,
} from 'lucide-react';
import { pageLayouts } from '@/components/common/pageLayouts';
import {
  departmentKeys,
  departmentName,
  roleName,
} from '@/features/department/utils/identity';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { kindLabels } from '@/features/department/schemas/board';
import { readLabSnapshot } from '@/features/ai-lab/utils/report';
import { useStored } from '@/features/workspace/hooks/useStored';
import { HomeWorkNotes } from '@/features/work-notes/components/HomeWorkNotes';
import { reportDate, reportExcerpt } from '../utils/reportPresentation';
import { ExecutiveDepartmentReports } from './ExecutiveDepartmentReports';
import { HomeOmokBriefing } from './HomeOmokBriefing';

const kindColor: Record<string, string> = {
  general: 'bg-primary',
  lms_summary: 'bg-[#6b7fc7]',
  lms_parent: 'bg-[#d9a441]',
  lab_report: 'bg-[#518e83]',
  lms_course: 'bg-[#b45317]',
};
const departmentIcon = { service: BookOpen, lab: FlaskConical } as const;
const card = 'rounded-2xl bg-[#f7f7f9] p-5';

/**
 * 관리자 홈. 직원 홈과 같은 배치(인사말 → 오목이 배너·요약 → 본문·우측 위젯)를 쓴다.
 * 관리자는 확정된 보고만 본다(기획서 v8 권한표).
 */
export function ExecutiveHome() {
  // 렌더마다 시각이 바뀌지 않게 화면을 연 시각으로 이번 주를 센다
  const [openedAt] = useState(() => Date.now());
  const {
    documents,
    identity,
    ready,
    error: documentsError,
    retry: retryDocuments,
  } = useDepartmentDocuments();
  const session = useAuthenticatedIdentity();
  const summary = useQuery({
    queryKey: [...homeKey, 'reports', session?.user.id],
    queryFn: ({ signal }) => getReportSummary(signal),
    enabled: session?.user.role === 'ADMIN',
    retry: false,
  });
  const [profile] = useStored(
    `v8-profile-${identity.role}-${identity.department}`,
    { name: roleName.ADMIN },
  );
  const name = session?.user.name || profile.name || roleName.ADMIN;
  const reports =
    identity.role === 'ADMIN'
      ? documents
          .filter((d) => d.status === '확정')
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  const latestWire = summary.data?.latest;
  const latest = session
    ? latestWire
      ? {
          id: latestWire.id,
          title: latestWire.title,
          department: latestWire.department_key,
          updatedAt: latestWire.updated_at,
          author: latestWire.author.name,
          body: '',
          kind: latestWire.kind,
          status: '확정' as const,
          reason: '',
        }
      : undefined
    : reports[0];
  const previewLab = reports.find((d) => d.kind === 'lab_report');
  const latestLab = session ? summary.data?.latest_lab_report : previewLab;
  const snapshot = !session && previewLab ? readLabSnapshot(previewLab) : null;
  const ranking = (snapshot?.models ?? [])
    .map((m) => ({
      name: m.name.split(' · ')[0],
      accuracy: m.metrics.find((v) => v.name === '기본 정확도')?.value ?? 0,
      latency: (m.metrics.find((v) => v.name === '응답 속도') ?? m.metrics[4])
        ?.value,
    }))
    .sort((a, b) => b.accuracy - a.accuracy);
  const kinds = Object.entries(kindLabels)
    .map(([kind, label]) => ({
      kind,
      label,
      value: session
        ? (summary.data?.by_kind.find((k) => k.kind === kind)?.count ?? 0)
        : reports.filter((d) => d.kind === kind).length,
    }))
    .filter((k) => k.value > 0);
  const weekAgo = openedAt - 7 * 24 * 60 * 60 * 1000;
  const total = kinds.reduce((sum, k) => sum + k.value, 0);
  const thisWeek = session
    ? (summary.data?.this_week ?? 0)
    : reports.filter((d) => new Date(d.updatedAt).getTime() >= weekAgo).length;
  const todayLabel = new Date().toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  const stats = [
    { label: '확정된 보고', value: total, Icon: FileCheck2 },
    {
      label: departmentName.service,
      value: reports.filter((d) => d.department === 'service').length,
      Icon: BookOpen,
    },
    {
      label: departmentName.lab,
      value: reports.filter((d) => d.department === 'lab').length,
      Icon: FlaskConical,
    },
    {
      label: '자동 생성 보고',
      value: kinds
        .filter((k) => k.kind !== 'general')
        .reduce((sum, k) => sum + k.value, 0),
      Icon: Layers3,
    },
  ];

  if (
    session &&
    (summary.isError || documentsError || summary.isPending || !ready)
  )
    return (
      <section className={pageLayouts.employeeHome}>
        <h1 className="text-3xl font-bold">오늘의 보고</h1>
        {summary.isError || documentsError ? (
          <div role="alert">
            {summary.error?.message || documentsError}
            <Button
              onClick={() => {
                void summary.refetch();
                void retryDocuments();
              }}
              variant="outline"
            >
              다시 시도
            </Button>
          </div>
        ) : (
          <p role="status">보고 현황을 불러오는 중…</p>
        )}
      </section>
    );
  return (
    <div
      data-workspace
      data-executive-home
      className={pageLayouts.employeeHome}
    >
      <div className="mt-4 mb-2 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-muted-foreground">
            {todayLabel}
          </span>
          <h1 className="m-0 text-4xl leading-[1.15] font-bold tracking-tight text-balance break-keep sm:text-5xl">
            오늘의 보고
          </h1>
        </div>
        <Link
          href="/reports"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white no-underline transition-opacity hover:opacity-90"
        >
          전체 보고함
          <ArrowUpRight size={15} />
        </Link>
      </div>

      {/* 1행: 오목이 배너 · 보고 현황(같은 높이), 2행: 최근 보고·AI 평가 · 부서별 도착·보고 구성 */}
      <div className={pageLayouts.homeColumns}>
        <div className="@container/desks min-w-0">
          <HomeOmokBriefing name={name} />
        </div>
        <section
          aria-labelledby="executive-stats-title"
          className={`${card} flex min-w-0 flex-col`}
        >
          <header className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="executive-stats-title"
              className="m-0 text-base font-semibold"
            >
              보고 현황
            </h2>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-primary">
              이번 주 도착 {thisWeek}건
            </span>
          </header>
          <div className="grid flex-1 grid-cols-2 gap-2">
            {stats.map(({ label, value, Icon }) => (
              <div
                key={label}
                className="flex min-w-0 flex-col justify-between rounded-xl bg-white p-3"
              >
                <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Icon size={13} className="shrink-0 text-primary" />
                  <span className="truncate">{label}</span>
                </span>
                <strong className="mt-1 text-2xl font-semibold tabular-nums">
                  {value}
                  <span className="ml-0.5 text-xs font-normal text-muted-foreground">
                    건
                  </span>
                </strong>
              </div>
            ))}
          </div>
        </section>

        <div className="flex min-w-0 flex-col gap-5">
          <section
            aria-labelledby="latest-report-title"
            className="rounded-2xl border border-border/70 bg-white p-6"
          >
            <p className="m-0 flex flex-wrap items-center gap-2 text-xs font-semibold text-primary">
              <FileCheck2 size={14} />
              최근 도착한 보고
              {latest && (
                <span className="font-normal text-muted-foreground">
                  {departmentName[latest.department]} ·{' '}
                  {reportDate(latest.updatedAt)} · {latest.author}
                </span>
              )}
            </p>
            <h2
              id="latest-report-title"
              className="mt-3 mb-0 text-xl font-bold tracking-tight"
            >
              {latest?.title ?? '아직 확정된 보고가 없어요'}
            </h2>
            <p className="mt-2 mb-0 line-clamp-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {latest
                ? reportExcerpt(latest)
                : '부서에서 문서를 확정하면 이곳에 가장 먼저 보여 드려요.'}
            </p>
            <Link
              href={latest ? `/documents/${latest.id}` : '/reports'}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary no-underline"
            >
              {latest ? '보고 읽기' : '보고함 열기'}
              <ArrowRight size={15} />
            </Link>
          </section>

          <section
            aria-labelledby="ai-summary-title"
            className="rounded-2xl border border-border/70 bg-white p-6"
          >
            <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="ai-summary-title"
                  className="m-0 text-base font-semibold"
                >
                  최근 AI 평가
                </h2>
                <p className="mt-1 mb-0 text-xs text-muted-foreground">
                  {latestLab
                    ? `${latestLab.title}${session ? '' : ' · 모의 평가'}`
                    : 'AI LAB 평가 보고서가 도착하면 모델별 결과를 보여 드려요.'}
                </p>
              </div>
              {latestLab && (
                <Link
                  href={`/documents/${latestLab.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary no-underline"
                >
                  전체 분석
                  <ArrowUpRight size={13} />
                </Link>
              )}
            </header>
            {ranking.length ? (
              <>
                <div className="grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)_3rem_3.5rem] items-center gap-x-3 gap-y-3 text-xs">
                  <span className="text-[11px] text-muted-foreground">
                    모델
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    기본 정확도
                  </span>
                  <span />
                  <span className="text-right text-[11px] text-muted-foreground">
                    응답 속도
                  </span>
                  {ranking.map((m, i) => (
                    <div key={m.name} className="contents">
                      <span className="truncate font-semibold">{m.name}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-[#f0eff3]">
                        <span
                          className={`block h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-[#c9c4cf]'}`}
                          style={{ width: `${m.accuracy}%` }}
                        />
                      </span>
                      <span className="text-right font-semibold tabular-nums">
                        {m.accuracy}%
                      </span>
                      <span className="text-right text-muted-foreground tabular-nums">
                        {m.latency ?? '-'}초
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 rounded-xl bg-[#f7f5f9] px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
                  정확도와 응답 속도를 함께 보세요. 이 시연 수치는 실제 모델
                  선정 근거가 아닙니다.
                </div>
              </>
            ) : (
              <p className="m-0 grid min-h-28 place-items-center rounded-xl bg-muted/40 p-5 text-center text-sm text-muted-foreground">
                {latestLab
                  ? '이전 보고서에는 비교 측정값이 없어요. 보고서 원문을 확인해 주세요.'
                  : '아직 도착한 AI LAB 보고서가 없어요.'}
              </p>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="arrivals-title" className={card}>
            <h2
              id="arrivals-title"
              className="m-0 mb-3 text-base font-semibold"
            >
              부서별 최근 도착
            </h2>
            <div className="grid gap-2">
              {departmentKeys.map((key) => {
                const doc = reports.find((d) => d.department === key);
                const Icon = departmentIcon[key];
                return (
                  <Link
                    key={key}
                    href={doc ? `/documents/${doc.id}` : '/reports'}
                    className="flex items-center gap-3 rounded-xl bg-white p-3 text-foreground no-underline transition-colors hover:bg-white/70"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#f6e8ec] text-primary">
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] text-muted-foreground">
                        {departmentName[key]} ·{' '}
                        {doc
                          ? `${reportDate(doc.updatedAt)} · ${doc.author}`
                          : '보고 대기 중'}
                      </span>
                      <strong className="block truncate text-xs font-medium">
                        {doc?.title ?? '아직 확정된 보고가 없어요'}
                      </strong>
                    </span>
                    <ArrowUpRight size={13} className="shrink-0" />
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="kinds-title" className={`${card} flex-1`}>
            <h2 id="kinds-title" className="m-0 mb-3 text-base font-semibold">
              보고 구성
            </h2>
            {total ? (
              <>
                <div
                  className="flex h-2.5 overflow-hidden rounded-full bg-white"
                  aria-hidden
                >
                  {kinds.map((k) => (
                    <span
                      key={k.kind}
                      className={kindColor[k.kind]}
                      style={{ width: `${(k.value / total) * 100}%` }}
                    />
                  ))}
                </div>
                <ul className="m-0 mt-4 grid list-none gap-2 p-0">
                  {kinds.map((k) => (
                    <li
                      key={k.kind}
                      className="flex items-center gap-2 text-xs"
                    >
                      <span
                        aria-hidden
                        className={`size-2 rounded-full ${kindColor[k.kind]}`}
                      />
                      <span className="flex-1">{k.label}</span>
                      <strong className="font-semibold tabular-nums">
                        {k.value}건
                      </strong>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="m-0 py-6 text-sm text-muted-foreground">
                확정된 보고가 없어요.
              </p>
            )}
          </section>
        </div>
      </div>

      <ExecutiveDepartmentReports reports={reports} />
      <HomeWorkNotes identity={identity} />
    </div>
  );
}
