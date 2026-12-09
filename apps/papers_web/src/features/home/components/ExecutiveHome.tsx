'use client';
import { PageTitle } from '@/components/common/PageTitle';
import Link from 'next/link';
import {
  ArrowUpRight,
  ArrowRight,
  FileCheck2,
  BookOpen,
  FlaskConical,
} from 'lucide-react';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import {
  departmentName,
  departmentKeys,
} from '@/features/department/utils/identity';
import { kindLabels } from '@/features/department/schemas/board';
export function ExecutiveHome() {
  const { documents, identity } = useDepartmentDocuments();
  const reports =
    identity.role === 'CEO'
      ? documents
          .filter((d) => d.status === '확정')
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : [];
  const latest = reports[0];
  return (
    <section
      data-workspace
      data-executive-home
      className="w-full max-w-[1200px] self-center space-y-6"
    >
      <header>
        <PageTitle>팀의 성과를 한눈에 살펴보세요</PageTitle>
        <p className="mt-2 text-sm text-muted-foreground">
          확정된 보고를 바탕으로 다음 결정을 준비하세요.
        </p>
      </header>
      <section className="grid overflow-hidden rounded-2xl bg-[#f6f1ee] md:grid-cols-[1fr_260px]">
        <div className="p-7">
          <span className="flex items-center gap-2 text-xs font-medium text-primary">
            <FileCheck2 size={16} /> 가장 최근에 도착한 보고
          </span>
          <h2 className="mb-3 mt-5 text-2xl font-semibold tracking-tight">
            {latest?.title ?? '팀의 첫 보고를 기다리고 있어요'}
          </h2>
          <p className="mb-5 line-clamp-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {latest?.body ??
              '각 부서에서 확정한 문서를 이곳에서 확인할 수 있어요.'}
          </p>
          <Link
            href={latest ? `/documents/${latest.id}` : '/reports'}
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary"
          >
            {latest ? '보고 읽기' : '보고함 열기'}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="flex flex-col justify-center gap-5 bg-[#eee7e2] p-7">
          {departmentKeys.map((key) => (
            <div key={key} className="flex items-center justify-between">
              <span className="text-sm text-secondary-foreground">
                {departmentName[key]} 보고
              </span>
              <strong className="text-3xl font-semibold tabular-nums">
                {reports.filter((d) => d.department === key).length}
              </strong>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-5 md:grid-cols-2">
        {departmentKeys.map((key) => {
          const docs = reports.filter((d) => d.department === key);
          const Icon = key === 'service' ? BookOpen : FlaskConical;
          return (
            <section
              key={key}
              className={`rounded-2xl p-6 ${key === 'service' ? 'bg-[#f1f6f4]' : 'bg-[#f4f2f8]'}`}
            >
              <header className="mb-5 flex items-center gap-3">
                <span className="rounded-xl bg-white p-2.5">
                  <Icon size={20} />
                </span>
                <div>
                  <h2 className="text-lg font-semibold">
                    {departmentName[key]}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {key === 'service'
                      ? '학습 운영과 서비스 품질'
                      : '학습 AI 연구와 모델 평가'}
                  </p>
                </div>
              </header>
              <ul className="m-0 list-none divide-y divide-border/70 p-0">
                {docs.slice(0, 3).map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`/documents/${d.id}`}
                      className="flex items-center gap-3 py-4 text-foreground"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="text-xs text-muted-foreground">
                          {kindLabels[d.kind]}
                        </span>
                        <h3 className="mt-1 truncate text-sm font-medium">
                          {d.title}
                        </h3>
                      </div>
                      <ArrowUpRight
                        size={16}
                        className="text-muted-foreground"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
              {!docs.length && (
                <p className="py-8 text-sm text-muted-foreground">
                  아직 도착한 보고가 없어요.
                </p>
              )}
            </section>
          );
        })}
      </div>
      <section className="rounded-2xl border border-border/70 p-6">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">최근 보고 흐름</h2>
          <Link
            href="/reports"
            className="inline-flex items-center gap-2 text-xs text-muted-foreground"
          >
            보고함 전체 보기
            <ArrowRight size={14} />
          </Link>
        </header>
        {reports.slice(0, 5).map((d) => (
          <Link
            key={d.id}
            href={`/documents/${d.id}`}
            className="flex flex-wrap items-center gap-3 border-t border-border/60 py-4 text-sm text-foreground"
          >
            <time className="w-20 text-xs text-muted-foreground">
              {new Date(d.updatedAt).toLocaleDateString('ko-KR', {
                month: 'short',
                day: 'numeric',
              })}
            </time>
            <span className="text-xs text-muted-foreground">
              {departmentName[d.department]}
            </span>
            <strong className="min-w-0 flex-1 truncate font-medium">
              {d.title}
            </strong>
            <span className="text-xs text-muted-foreground">{d.author}</span>
          </Link>
        ))}
      </section>
    </section>
  );
}
