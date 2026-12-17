'use client';
import { formatDay } from '@/lib/utils';
import { CourseReportView } from '@/features/course-logs/components/CourseReportView';
import { LearningReportView } from '@/features/learning/components/LearningReportView';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ArrowUpRight, ArrowLeft, FileText } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { Button, Input, OptionSelect } from '@/components/ui';
import { LabReportDocument } from '@/features/ai-lab/components/LabReportDocument';
import { DynamicEditor } from '@/features/editor/components/DynamicEditor';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { departmentName } from '@/features/department/utils/identity';
import {
  kindLabels,
  type DepartmentDocument,
} from '@/features/department/schemas/board';

export function ReportCard({
  doc,
  onOpen,
}: {
  doc: DepartmentDocument;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex min-h-56 flex-col rounded-2xl border border-border/70 bg-white p-5 text-left transition-colors hover:border-primary/40 hover:bg-[#fcf9f8]"
    >
      <span className="mb-6 flex w-full items-center justify-between gap-2">
        <span
          className={`rounded-md px-2 py-1 text-xs ${doc.department === 'lab' ? 'bg-violet-50 text-violet-700' : 'bg-teal-50 text-teal-700'}`}
        >
          {departmentName[doc.department]}
        </span>
        <ArrowUpRight
          size={16}
          className="text-muted-foreground group-hover:text-primary"
        />
      </span>
      <span className="mb-2 text-xs text-muted-foreground">
        {kindLabels[doc.kind]}
      </span>
      <strong className="line-clamp-2 text-lg font-semibold leading-snug">
        {doc.title}
      </strong>
      <span className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {doc.body || '문서를 열어 보고 내용을 확인하세요.'}
      </span>
      <span className="mt-auto flex w-full items-center justify-between gap-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
        <span>{doc.author}</span>
        <time>{formatDay(doc.updatedAt)}</time>
      </span>
    </button>
  );
}
export function ExecutiveReports() {
  const {
    documents,
    identity,
    ready,
    authenticated,
    error,
    retry,
    starredIds,
  } = useDepartmentDocuments();
  const router = useRouter();
  const [starredOnly, setStarredOnly] = useState(false);
  const [query, setQuery] = useState(''),
    [department, setDepartment] = useState('all'),
    [kind, setKind] = useState('all'),
    [selected, setSelected] = useState<string | null>(null);
  if (!ready) return <PageSkeleton variant="reports" />;
  if (error)
    return (
      <div role="alert">
        <p>{error}</p>
        <Button onClick={retry}>다시 불러오기</Button>
      </div>
    );
  if (identity.role !== 'ADMIN')
    return (
      <p className="py-10 text-muted-foreground">
        관리자가 보고받은 문서를 확인하는 공간이에요.
      </p>
    );
  const reports = documents
    .filter((d) => d.status === '확정')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const chosen = reports.find((d) => d.id === selected);
  const shown = reports.filter(
    (d) =>
      (!starredOnly || starredIds.includes(d.id)) &&
      (department === 'all' || d.department === department) &&
      (kind === 'all' || d.kind === kind) &&
      `${d.title} ${d.author}`
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <section
      data-workspace
      className="w-full max-w-[1200px] self-center space-y-6"
    >
      {chosen ? (
        <>
          <header className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={() => setSelected(null)}>
              <ArrowLeft size={16} /> 보고함
            </Button>
            <span className="text-xs text-muted-foreground">
              {departmentName[chosen.department]} · {kindLabels[chosen.kind]} ·{' '}
              {chosen.author}
            </span>
          </header>
          <article className="w-full rounded-2xl bg-[#fafafa] p-5 sm:p-10">
            <PageTitle>{chosen.title}</PageTitle>
            <p className="mb-8 mt-3 text-xs text-muted-foreground">
              {formatDay(chosen.updatedAt)} 확정
            </p>
            <div className="rounded-xl bg-white p-4 sm:p-8">
              {chosen.kind === 'lab_report' ? (
                <LabReportDocument doc={chosen} />
              ) : chosen.kind === 'lms_course' ? (
                <CourseReportView doc={chosen} />
              ) : chosen.kind === 'lms_summary' ||
                chosen.kind === 'lms_parent' ? (
                <LearningReportView doc={chosen} />
              ) : (
                <>
                  <DynamicEditor
                    key={chosen.id}
                    body={chosen.body}
                    sections={chosen.sections}
                  />
                </>
              )}
            </div>
          </article>
        </>
      ) : (
        <>
          <header>
            <PageTitle>보고받은 문서</PageTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              서비스팀과 LAB팀에서 확정한 보고를 확인하세요.
            </p>
          </header>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex h-11 w-full items-center gap-2 rounded-xl bg-muted/70 px-3 sm:w-80">
              <Search size={17} className="text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="제목·작성자 검색"
                aria-label="보고 문서 검색"
                className="border-0 bg-transparent p-0 shadow-none"
              />
            </label>
            {authenticated && (
              <Button
                variant={starredOnly ? 'default' : 'outline'}
                aria-pressed={starredOnly}
                onClick={() => setStarredOnly(!starredOnly)}
              >
                즐겨찾기만 보기
              </Button>
            )}
            <OptionSelect
              label="부서"
              value={department}
              onChange={setDepartment}
              options={[
                { value: 'all', label: '전체 부서' },
                { value: 'service', label: '서비스팀' },
                { value: 'lab', label: 'LAB팀' },
              ]}
            />
            <OptionSelect
              label="문서 종류"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'all', label: '모든 종류' },
                ...Object.entries(kindLabels).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((d) => (
              <ReportCard
                key={d.id}
                doc={d}
                onOpen={() =>
                  authenticated
                    ? router.push(`/documents/${d.id}`)
                    : setSelected(d.id)
                }
              />
            ))}
          </div>
          {!shown.length && (
            <div className="grid justify-items-center gap-3 rounded-2xl bg-muted/40 py-20 text-muted-foreground">
              <FileText size={32} />
              <p>
                {reports.length
                  ? '조건에 맞는 보고가 없어요.'
                  : '확정된 보고가 도착하면 여기에 표시돼요.'}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
