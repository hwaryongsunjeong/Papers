import Link from 'next/link';
import { CompanyNavigation } from '@/features/company/components/CompanyNavigation';
export const menuItems = [
  ['홈', '/'],
  ['캘린더', '/calendar'],
  ['보드', '/spaces/demo/board'],
  ['템플릿', '/spaces/demo/templates'],
  ['블록', '/spaces/demo/blocks'],
  ['문서 작성', '/spaces/demo/docs/new/edit'],
  ['전달받은 보고서', '/spaces/demo/reports'],
  ['구성원 보기', '/spaces/demo/members'],
  ['스페이스 설정', '/spaces/demo/settings'],
  ['오목이', '/spaces/demo/omok'],
  ['알림', '/notifications'],
  ['통합 검색', '/search'],
  ['내 정보', '/me'],
];
export function Menu({
  space = 'demo',
  hasSpace = true,
  spaces = [],
  canAddSpace = false,
  onSpaceSelect,
}: {
  space?: string;
  hasSpace?: boolean;
  spaces?: { id: string; name: string; href: string }[];
  canAddSpace?: boolean;
  onSpaceSelect?: (id: string) => void;
}) {
  return (
    <nav aria-label="페이지 이동">
      {menuItems
        .filter(([, url]) => hasSpace || !url.startsWith('/spaces/'))
        .map(([name, url]) => (
          <Link
            key={url}
            className="rounded-lg px-3 py-2.5 text-sm text-foreground no-underline hover:bg-muted focus-visible:outline-primary"
            href={
              space === 'new' && url.startsWith('/spaces/')
                ? '/spaces/new'
                : url.replace(
                    '/spaces/demo/',
                    '/spaces/' + encodeURIComponent(space) + '/',
                  )
            }
          >
            {name}
          </Link>
        ))}
      <CompanyNavigation />
      {!!spaces.length && (
        <div className="mt-3 grid gap-1 border-t pt-4">
          <p className="px-3 pb-1 text-xs text-muted-foreground">
            스페이스 선택
          </p>
          {spaces.map((s) => (
            <Link
              key={s.id}
              href={s.href}
              onClick={() => onSpaceSelect?.(s.id)}
              aria-current={hasSpace && space === s.id ? 'page' : undefined}
              className="rounded-lg px-3 py-2.5 text-sm text-foreground no-underline hover:bg-muted aria-[current=page]:bg-muted"
            >
              {s.name}
            </Link>
          ))}
        </div>
      )}
      {canAddSpace && (
        <Link
          href="/spaces/new"
          className="mt-2 rounded-lg bg-muted px-3 py-2.5 text-sm font-medium text-primary no-underline"
        >
          + 스페이스 추가하기
        </Link>
      )}
    </nav>
  );
}
