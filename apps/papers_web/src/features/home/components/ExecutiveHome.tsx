'use client';
import { PageTitle } from '@/components/common/PageTitle';

import Link from 'next/link';
import { ArrowUpRight, FileCheck2, Building2 } from 'lucide-react';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import {
  departmentName,
  departmentKeys,
} from '@/features/department/utils/identity';
import { kindLabels } from '@/features/department/schemas/board';
export function ExecutiveHome() {
  const { documents } = useDepartmentDocuments();
  const reports = documents
    .filter((d) => d.status === '확정')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return (
    <section
      data-workspace
      data-executive-home
      className="mx-auto w-full max-w-[1440px] self-center space-y-6"
    >
      <header>
        <p className="text-xs text-muted-foreground">대표 · 보고함</p>
        <PageTitle className="m-0 pt-2 text-3xl font-bold">
          오늘 도착한 보고를 살펴보세요
        </PageTitle>
        <p className="pt-2 text-sm text-muted-foreground">
          두 부서에서 확정한 문서를 한곳에 모았어요.
        </p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        {departmentKeys.map((key) => (
          <Link
            key={key}
            href={`/departments/${key}/board`}
            className="flex items-center justify-between rounded-2xl border border-border bg-muted/40 p-6 text-foreground"
          >
            <div>
              <Building2 size={22} className="mb-5 text-muted-foreground" />
              <h2 className="m-0 text-lg font-semibold">
                {departmentName[key]}
              </h2>
              <p className="pt-2 text-sm text-muted-foreground">
                확정 문서 {reports.filter((d) => d.department === key).length}건
              </p>
            </div>
            <ArrowUpRight size={22} />
          </Link>
        ))}
      </div>
      <section className="rounded-2xl border border-border p-6">
        <header className="mb-5 flex items-center gap-2">
          <FileCheck2 size={18} />
          <h2 className="m-0 text-base font-semibold">최근 확정 문서</h2>
        </header>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reports.slice(0, 9).map((d) => (
            <Link
              href={`/documents/${d.id}`}
              key={d.id}
              className="rounded-xl border border-border bg-[#faf9f6] p-5 text-foreground hover:border-primary/30"
            >
              <span className="text-xs text-muted-foreground">
                {departmentName[d.department]} · {kindLabels[d.kind]}
              </span>
              <h3 className="mb-4 mt-3 text-base font-semibold">{d.title}</h3>
              <span className="text-xs text-muted-foreground">
                {d.author} · {new Date(d.updatedAt).toLocaleDateString('ko-KR')}
              </span>
            </Link>
          ))}
        </div>
        {!reports.length && (
          <p className="py-8 text-sm text-muted-foreground">
            아직 도착한 확정 문서가 없어요.
          </p>
        )}
      </section>
    </section>
  );
}
