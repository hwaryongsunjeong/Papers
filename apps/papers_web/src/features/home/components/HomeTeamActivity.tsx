'use client';
import { useQuery } from '@tanstack/react-query';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { getActivities, homeKey } from '../api/home-v2';
import { Button } from '@/components/ui';
import Link from 'next/link';
import { ArrowUpRight, MessageSquare, FileClock } from 'lucide-react';
import type { DepartmentDocument } from '@/features/department/schemas/board';
export function HomeTeamActivity({
  documents,
}: {
  documents: DepartmentDocument[];
}) {
  const session = useAuthenticatedIdentity();
  const department = session?.user.department_key;
  const query = useQuery({
    queryKey: [...homeKey, 'activities', session?.user.id, department],
    queryFn: ({ signal }) => getActivities(department!, signal),
    enabled: !!session && session.user.role !== 'ADMIN' && !!department,
    retry: false,
  });
  const statuses = {
    draft: '작성',
    review: '검토 요청',
    confirmed: '확정',
    rejected: '반려',
  };
  const activities = session
    ? (query.data?.items ?? []).slice(0, 5).map((a, i) => ({
        id: `${a.document.id}-${a.created_at}-${i}`,
        href: `/documents/${a.document.id}`,
        author: a.actor.name,
        title: a.document.title,
        description:
          a.type === 'comment'
            ? (a.comment_excerpt ?? '댓글')
            : `문서 ${a.to_status ? statuses[a.to_status] : '상태 변경'}`,
        date: a.created_at,
        comment: a.type === 'comment',
      }))
    : documents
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
        <h2 className="m-0 text-base font-semibold">팀의 최근 기록</h2>
        <span className="text-xs text-muted-foreground">
          문서 변경 · 코멘트
        </span>
      </header>
      {session && query.isPending && (
        <p role="status" className="text-xs text-muted-foreground">
          최근 활동을 불러오는 중…
        </p>
      )}
      {session && query.isError && (
        <div role="alert" className="text-xs text-destructive">
          {query.error.message}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void query.refetch()}
          >
            다시 시도
          </Button>
        </div>
      )}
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
              <p className="m-0 truncate text-xs">
                <strong className="font-medium">{a.author}</strong>
                <span className="ml-2 text-muted-foreground">
                  {a.description}
                </span>
              </p>
              <p className="m-0 mt-1 truncate text-xs text-muted-foreground">
                {a.title}
              </p>
            </div>
            <time className="text-xs text-muted-foreground">
              {a.date.slice(5, 10).replace('-', '.')}
            </time>
            <ArrowUpRight size={12} className="text-muted-foreground" />
          </Link>
        ))}
        {!activities.length && (!session || query.isSuccess) && (
          <p className="py-4 text-xs text-muted-foreground">
            아직 기록된 팀 활동이 없어요.
          </p>
        )}
      </div>
    </section>
  );
}
