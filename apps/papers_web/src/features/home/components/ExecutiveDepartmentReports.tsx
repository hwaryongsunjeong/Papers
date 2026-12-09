import Link from 'next/link';
import { ArrowUpRight, FlaskConical, BookOpen } from 'lucide-react';
import {
  departmentKeys,
  departmentName,
} from '@/features/department/utils/identity';
import {
  kindLabels,
  type DepartmentDocument,
} from '@/features/department/schemas/board';
import { reportDate, reportExcerpt } from '../utils/reportPresentation';
export function ExecutiveDepartmentReports({
  reports,
}: {
  reports: DepartmentDocument[];
}) {
  return (
    <div className="grid gap-5 @min-[700px]/workspace:grid-cols-2">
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
                        {kindLabels[d.kind]} · {reportDate(d.updatedAt)} ·{' '}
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
  );
}
