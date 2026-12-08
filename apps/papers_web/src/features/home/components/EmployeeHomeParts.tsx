import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowUpRight, FileText, Star } from 'lucide-react';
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
      className={`min-w-0 rounded-2xl border border-border/70 bg-white p-6 ${className}`}
    >
      <header className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            aria-label={`${title} 더 보기`}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowUpRight size={18} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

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
    <div className="space-y-1">
      {items.slice(0, 3).map((d) => (
        <div
          key={d.id}
          className="group flex items-center gap-3 rounded-xl py-3"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
            <FileText size={17} />
          </span>
          <Link
            href={`/documents/${d.id}`}
            className="min-w-0 flex-1 text-foreground"
          >
            <span className="block truncate text-sm font-medium group-hover:underline">
              {d.title}
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {d.author} · {d.status}
            </span>
          </Link>
          <button
            aria-label={`${d.title} 즐겨찾기`}
            aria-pressed={stars.includes(d.id)}
            onClick={() =>
              setStars((current) =>
                current.includes(d.id)
                  ? current.filter((id) => id !== d.id)
                  : [...current, d.id],
              )
            }
            className="shrink-0 border-0 bg-transparent p-1 text-muted-foreground"
          >
            <Star
              size={15}
              className={
                stars.includes(d.id) ? 'fill-amber-300 text-amber-500' : ''
              }
            />
          </button>
        </div>
      ))}
    </div>
  ) : (
    <p className="py-5 text-sm leading-6 text-muted-foreground">{empty}</p>
  );
}
