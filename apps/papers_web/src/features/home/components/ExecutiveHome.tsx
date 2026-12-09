'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  FileCheck2,
  BookOpen,
  FlaskConical,
  Layers3,
} from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { DataChart } from '@/components/common/DataChart';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import {
  departmentName,
  departmentKeys,
} from '@/features/department/utils/identity';
import {
  kindLabels,
  type DepartmentDocument,
} from '@/features/department/schemas/board';
import {
  readLabSnapshot,
  labReportSummary,
} from '@/features/ai-lab/utils/report';

function reportExcerpt(doc: DepartmentDocument) {
  const lab = doc.kind === 'lab_report' ? readLabSnapshot(doc) : null;
  return lab
    ? labReportSummary(lab)
    : doc.body
        .replace(/^#+\s.*$/gm, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 150);
}
function date(value: string) {
  return new Date(value).toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
  });
}
export function ExecutiveHome() {
  const { documents, identity } = useDepartmentDocuments();
  const reports =
    identity.role === 'CEO'
      ? documents
          .filter((d) => d.status === '확정')
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  const latest = reports[0];
  const latestLab = reports.find((d) => d.kind === 'lab_report');
  const snapshot = latestLab ? readLabSnapshot(latestLab) : null;
  const reportKinds = Object.entries(kindLabels)
    .map(([kind, label]) => ({
      label,
      value: reports.filter((d) => d.kind === kind).length,
    }))
    .filter((d) => d.value > 0);
  return (
    <section data-workspace data-executive-home className="w-full space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-widest text-primary">
            PAPERS · EXECUTIVE OVERVIEW
          </p>
          <PageTitle>팀의 보고에서 다음 결정을 준비하세요</PageTitle>
          <p className="mt-2 text-sm text-muted-foreground">
            확정된 문서와 평가 결과를 모아, 검토할 내용을 한곳에서 확인합니다.
          </p>
        </div>
        <Link
          href="/reports"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-medium text-white"
        >
          전체 보고함
          <ArrowUpRight size={14} />
        </Link>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: '확정된 보고',
            value: reports.length,
            hint: '전체 부서의 열람 가능한 문서',
            Icon: FileCheck2,
          },
          {
            label: '서비스팀',
            value: reports.filter((d) => d.department === 'service').length,
            hint: '학습 운영 · 서비스 품질',
            Icon: BookOpen,
          },
          {
            label: 'LAB팀',
            value: reports.filter((d) => d.department === 'lab').length,
            hint: '학습 AI · 모델 평가',
            Icon: FlaskConical,
          },
          {
            label: '자동 생성 보고',
            value: reports.filter((d) => d.kind !== 'general').length,
            hint: '학습 로그 · AI LAB',
            Icon: Layers3,
          },
        ].map(({ label, value, hint, Icon }) => (
          <section
            key={label}
            className="flex items-center gap-4 rounded-xl border border-border/70 bg-white p-4"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-[#f6f0f2] text-primary">
              <Icon size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-medium text-muted-foreground">
                  {label}
                </h2>
                <strong className="text-2xl font-semibold tabular-nums">
                  {value}
                </strong>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
            </div>
          </section>
        ))}
      </div>
      <section className="grid overflow-hidden rounded-2xl bg-[#f8f0ed] lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="p-6 sm:p-7">
          <span className="flex items-center gap-2 text-xs font-semibold text-primary">
            <FileCheck2 size={15} />
            최근 도착한 보고
            {latest && (
              <span className="ml-2 font-normal text-muted-foreground">
                {departmentName[latest.department]} · {date(latest.updatedAt)}
              </span>
            )}
          </span>
          <h2 className="mb-3 mt-4 text-2xl font-semibold tracking-tight">
            {latest?.title ?? '아직 확정된 보고가 없어요'}
          </h2>
          <p className="mb-5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {latest
              ? reportExcerpt(latest)
              : '부서에서 문서를 확정하면 보고 내용과 도착 현황을 확인할 수 있습니다.'}
          </p>
          <Link
            href={latest ? `/documents/${latest.id}` : '/reports'}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            보고 읽기
            <ArrowRight size={15} />
          </Link>
        </div>
        <div className="flex flex-col justify-center gap-4 bg-[#7c2032] p-6 text-white">
          <p className="text-xs text-white/65">부서별 최근 도착</p>
          {departmentKeys.map((key) => {
            const doc = reports.find((d) => d.department === key);
            return (
              <Link
                key={key}
                href={doc ? `/documents/${doc.id}` : '/reports'}
                className="flex items-center justify-between gap-4 border-t border-white/15 pt-3 text-white"
              >
                <div>
                  <strong className="text-sm font-medium">
                    {departmentName[key]}
                  </strong>
                  <p className="mt-1 text-xs text-white/65">
                    {doc
                      ? date(doc.updatedAt) + ' · ' + doc.author
                      : '보고 대기 중'}
                  </p>
                </div>
                <ArrowUpRight size={17} />
              </Link>
            );
          })}
        </div>
      </section>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-2xl border border-border/70 bg-white p-6">
          <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">최근 AI 평가 살펴보기</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {snapshot
                  ? '모의 평가 · 후보 모델의 기본 정확도와 응답 시간'
                  : '확정된 AI LAB 보고서의 비교 결과'}
              </p>
            </div>
            {latestLab && (
              <Link
                href={`/documents/${latestLab.id}`}
                className="flex items-center gap-1 text-xs font-medium text-primary"
              >
                전체 분석
                <ArrowUpRight size={14} />
              </Link>
            )}
          </header>
          {snapshot ? (
            <>
              <div className="grid gap-5 lg:grid-cols-2">
                <DataChart
                  title="기본 정확도"
                  unit="%"
                  color="#8872b1"
                  data={snapshot.models.map((m) => ({
                    label: m.name.split(' · ')[0],
                    value: m.metrics[0].value,
                  }))}
                />
                <DataChart
                  title="첫 응답 시간 · p95"
                  unit="초"
                  color="#518e83"
                  data={snapshot.models.map((m) => ({
                    label: m.name.split(' · ')[0],
                    value: m.metrics[4].value,
                  }))}
                />
              </div>
              <div className="mt-4 rounded-xl bg-[#f7f5f9] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                정확도와 응답 시간을 함께 검토하세요. 안전성·과목별 결과는 전체
                분석에서 확인할 수 있습니다. 이 시연 수치는 실제 모델 선정
                근거가 아닙니다.
              </div>
            </>
          ) : (
            <div className="grid min-h-48 place-items-center rounded-xl bg-muted/40 p-5 text-center text-sm text-muted-foreground">
              {latestLab
                ? '이전 보고서에 비교 측정값이 없습니다. 보고서 원문을 확인하세요.'
                : 'AI LAB 평가 보고서가 도착하면 비교 차트가 표시됩니다.'}
            </div>
          )}
        </section>
        <section className="rounded-2xl bg-[#f7f6f8] p-6">
          <h2 className="mb-5 text-lg font-semibold">보고 구성</h2>
          {reports.length ? (
            <DataChart
              type="donut"
              title="확정 문서 유형"
              data={reportKinds}
              unit="건"
            />
          ) : (
            <p className="py-12 text-sm text-muted-foreground">
              확정된 보고가 없습니다.
            </p>
          )}
        </section>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {departmentKeys.map((key) => {
          const docs = reports.filter((d) => d.department === key);
          const Icon = key === 'lab' ? FlaskConical : BookOpen;
          return (
            <section
              key={key}
              className="rounded-2xl border border-border/70 p-5"
            >
              <header className="mb-2 flex items-center gap-2">
                <Icon size={18} className="text-primary" />
                <h2 className="text-base font-semibold">
                  {departmentName[key]} 보고
                </h2>
                <span className="ml-auto rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                  {docs.length}건
                </span>
              </header>
              <ul className="m-0 list-none divide-y divide-border/60 p-0">
                {docs.slice(0, 3).map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/documents/${d.id}`}
                      className="group flex items-start gap-3 py-4 text-foreground"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-muted-foreground">
                          {kindLabels[d.kind]} · {date(d.updatedAt)} ·{' '}
                          {d.author}
                        </p>
                        <h3 className="mt-1.5 text-sm font-semibold group-hover:text-primary">
                          {d.title}
                        </h3>
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {reportExcerpt(d)}
                        </p>
                      </div>
                      <ArrowUpRight
                        size={15}
                        className="mt-1 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              {!docs.length && (
                <p className="py-6 text-sm text-muted-foreground">
                  아직 확정된 보고가 없어요.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}
