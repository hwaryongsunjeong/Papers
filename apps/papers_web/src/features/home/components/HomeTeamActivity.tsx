import Link from 'next/link';
import { ArrowUpRight, MessageSquare, FileClock } from 'lucide-react';
import type { DepartmentDocument } from '@/features/department/schemas/board';
export function HomeTeamActivity({
  documents,
}: {
  documents: DepartmentDocument[];
}) {
  const activities = documents
    .flatMap((d) => [
      {
        id: d.id,
        href: `/documents/${d.id}`,
        author: d.author,
        title: d.title,
        description: `${d.status} 문서 업데이트`,
        date: d.updatedAt,
        comment: false,
      },
      ...(d.comments ?? []).map((c) => ({
        id: `${d.id}-${c.id}`,
        href: `/documents/${d.id}#comment-${c.id}`,
        author: c.author,
        title: d.title,
        description: c.text,
        date: c.updatedAt ?? c.createdAt ?? d.updatedAt,
        comment: true,
      })),
    ])
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 2);
  return (
    <section>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="m-0 text-[15px] font-semibold">팀의 최근 기록</h2>
        <span className="text-[10px] text-muted-foreground">
          문서 변경 · 코멘트
        </span>
      </header>
      <div className="divide-y divide-border/50">
        {activities.map((a) => (
          <Link
            key={a.id}
            href={a.href}
            className="flex items-center gap-3 py-3 text-foreground"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
              {a.comment ? (
                <MessageSquare size={14} />
              ) : (
                <FileClock size={14} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-[12px]">
                <strong className="font-medium">{a.author}</strong>
                <span className="ml-2 text-muted-foreground">
                  {a.description}
                </span>
              </p>
              <p className="m-0 mt-1 truncate text-[10px] text-muted-foreground">
                {a.title}
              </p>
            </div>
            <time className="text-[10px] text-muted-foreground">
              {a.date.slice(5, 10).replace('-', '.')}
            </time>
            <ArrowUpRight size={12} className="text-muted-foreground" />
          </Link>
        ))}
        {!activities.length && (
          <p className="py-4 text-[12px] text-muted-foreground">
            아직 기록된 팀 활동이 없어요.
          </p>
        )}
      </div>
    </section>
  );
}
