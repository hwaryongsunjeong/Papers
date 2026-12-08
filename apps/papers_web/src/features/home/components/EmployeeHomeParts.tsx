import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { FavoriteStar } from '@/components/common/FavoriteStar';
import type { DepartmentDocument } from '@/features/department/schemas/board';
export function Tile({
  title,
  subtitle,
  children,
  className = '',
  href,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  href?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-xl border border-border/80 bg-white p-4 ${className}`}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-[13px] font-semibold">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-[10px] text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            aria-label={`${title} 더 보기`}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowUpRight size={15} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
const statusColor: Record<string, string> = {
  작성: 'bg-slate-100 text-slate-600',
  검토: 'bg-blue-50 text-blue-700',
  반려: 'bg-orange-50 text-orange-700',
  확정: 'bg-emerald-50 text-emerald-700',
};
export function HomeDocumentList({
  items,
  empty,
  stars,
  setStars,
}: {
  items: DepartmentDocument[];
  empty: string;
  stars: string[];
  setStars: (next: (current: string[]) => string[]) => boolean;
}) {
  return items.length ? (
    <div className="divide-y divide-border/60">
      {items.slice(0, 3).map((d) => (
        <div key={d.id} className="group flex min-h-12 items-center gap-3 py-2">
          <button
            type="button"
            aria-label={`${d.title} 즐겨찾기`}
            aria-pressed={stars.includes(d.id)}
            onClick={() =>
              setStars((current) =>
                current.includes(d.id)
                  ? current.filter((id) => id !== d.id)
                  : [...current, d.id],
              )
            }
            className="grid size-6 shrink-0 place-items-center border-0 bg-transparent p-0 text-muted-foreground/60"
          >
            <FavoriteStar active={stars.includes(d.id)} size={14} />
          </button>
          <Link
            href={`/documents/${d.id}`}
            className="min-w-0 flex-1 text-foreground"
          >
            <span className="block truncate text-[12px] font-medium group-hover:text-primary">
              {d.title}
            </span>
            <span className="mt-1 block text-[10px] text-muted-foreground">
              {d.author} · {d.updatedAt.slice(5, 10).replace('-', '.')}
            </span>
          </Link>
          <span
            className={`shrink-0 rounded-md px-2 py-1 text-[10px] ${statusColor[d.status]}`}
          >
            {d.status}
          </span>
          <ArrowUpRight
            size={13}
            className="shrink-0 text-muted-foreground/60"
          />
        </div>
      ))}
    </div>
  ) : (
    <div className="grid min-h-36 place-items-center text-[12px] text-muted-foreground">
      {empty}
    </div>
  );
}
