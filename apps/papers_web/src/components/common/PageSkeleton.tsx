'use client';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import {
  EmployeeSkeleton,
  NotificationsSkeleton,
} from './skeletons/DirectorySkeletons';
import { HomeSkeleton } from './skeletons/HomeSkeleton';
import {
  BoardSkeleton,
  CalendarSkeleton,
  LabSkeleton,
} from './skeletons/WorkspaceSkeletons';
import { CatalogSkeleton } from './skeletons/CatalogSkeleton';
import { DocumentSkeleton } from './skeletons/DocumentSkeleton';
import {
  AccountSkeleton,
  AuthSkeleton,
  ReportsSkeleton,
  WorkNoteSkeleton,
  UtilitySkeleton,
} from './skeletons/SecondarySkeletons';
export type SkeletonVariant =
  | 'home'
  | 'executive'
  | 'board'
  | 'calendar'
  | 'lab'
  | 'library'
  | 'blocks'
  | 'document'
  | 'editor'
  | 'reports'
  | 'profile'
  | 'settings'
  | 'auth'
  | 'work-note'
  | 'employees'
  | 'table'
  | 'notifications'
  | 'search'
  | 'chat'
  | 'status'
  | 'article'
  | 'form';
export function skeletonVariant(path: string): SkeletonVariant {
  if (path === '/' || path.startsWith('/preview/home')) return 'home';
  if (/\/work-notes\//.test(path)) return 'work-note';
  if (/\/ai-lab$/.test(path)) return 'lab';
  if (/\/calendar$/.test(path)) return 'calendar';
  if (/\/blocks$/.test(path)) return 'blocks';
  if (/\/templates$|\/departments\/[^/]+\/documents$/.test(path))
    return 'library';
  if (/\/board$/.test(path)) return 'board';
  if (/\/edit$/.test(path)) return 'editor';
  if (/\/documents\/|\/docs\//.test(path)) return 'document';
  if (path === '/reports') return 'reports';
  if (/\/me$/.test(path)) return 'profile';
  if (/settings/.test(path)) return 'settings';
  if (
    /login|signup|password|onboarding|invite|verify-email|\/spaces\/new$/.test(
      path,
    )
  )
    return 'auth';
  if (/\/omok$/.test(path)) return 'chat';
  if (/\/dashboard\/learning$/.test(path)) return 'status';
  if (/\/(privacy|terms)$/.test(path)) return 'article';
  if (/\/contact$/.test(path)) return 'form';
  if (/\/admin\/users$|\/employees$/.test(path)) return 'employees';
  if (/\/notifications$/.test(path)) return 'notifications';
  if (/\/search$/.test(path)) return 'search';
  return 'table';
}
export function PageSkeleton({
  variant,
  documentHasSidebar,
}: {
  variant?: SkeletonVariant;
  documentHasSidebar?: boolean;
}) {
  const path = usePathname() ?? '/';
  const { identity, documents } = useDepartmentDocuments();
  const kind = variant ?? skeletonVariant(path);
  const doc = documents.find((d) => d.id === path.split('/').at(-1));
  const executive = identity.role === 'ADMIN';
  const document = kind === 'document' || kind === 'editor';
  const fills = document || ['board', 'lab', 'calendar'].includes(kind);
  const content =
    kind === 'home' || kind === 'executive' ? (
      <HomeSkeleton executive={executive || kind === 'executive'} />
    ) : kind === 'board' ? (
      executive ? (
        <ReportsSkeleton />
      ) : (
        <BoardSkeleton />
      )
    ) : kind === 'calendar' ? (
      <CalendarSkeleton />
    ) : kind === 'lab' ? (
      <LabSkeleton />
    ) : kind === 'library' || kind === 'blocks' ? (
      <CatalogSkeleton blocks={kind === 'blocks'} />
    ) : document ? (
      <DocumentSkeleton
        editing={kind === 'editor'}
        sidebar={documentHasSidebar ?? (!executive && doc?.status !== '확정')}
      />
    ) : kind === 'employees' ? (
      <EmployeeSkeleton />
    ) : kind === 'notifications' ? (
      <NotificationsSkeleton />
    ) : kind === 'reports' ? (
      <ReportsSkeleton />
    ) : kind === 'profile' || kind === 'settings' ? (
      <AccountSkeleton settings={kind === 'settings'} />
    ) : kind === 'auth' ? (
      <AuthSkeleton
        fields={/forgot-password/.test(path) ? 1 : /signup/.test(path) ? 4 : 2}
      />
    ) : kind === 'work-note' ? (
      <WorkNoteSkeleton />
    ) : (
      <UtilitySkeleton
        kind={kind as Parameters<typeof UtilitySkeleton>[0]['kind']}
      />
    );
  return (
    <div
      role="status"
      aria-label="콘텐츠 로딩"
      aria-busy="true"
      data-workspace={kind !== 'auth' ? '' : undefined}
      data-page-skeleton={kind === 'home' && executive ? 'executive' : kind}
      data-view={
        document ? (kind === 'editor' ? '문서 작성' : '문서 열람') : undefined
      }
      data-document-view={
        document ? (kind === 'editor' ? 'write' : 'read') : undefined
      }
      className={cn(
        'flex w-full min-w-0 shrink-0 flex-col motion-safe:animate-pulse',
        fills && 'min-h-0 flex-1',
      )}
    >
      <div aria-hidden className="contents">
        {content}
      </div>
    </div>
  );
}
