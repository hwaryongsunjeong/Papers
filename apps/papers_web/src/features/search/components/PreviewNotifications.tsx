'use client';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { NotificationsV2 } from './NotificationsV2';
import { formatDay } from '@/lib/utils';
import { searchClassNames } from '@/features/search/components/searchStyles';

import { useProduct } from '@/providers/ProductProvider';
import { ServerNotifications } from '@/features/search/components/ServerDiscovery';
import { Button } from '@/components/ui';
import { Bell } from 'lucide-react';
import { useStored } from '@/features/workspace/hooks/useStored';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { canReadDocument } from '@/features/department/utils/board';
import { departmentName } from '@/features/department/utils/identity';
import { Fragment, useState } from 'react';
import Link from 'next/link';

import { Workspace } from '@/features/workspace/components/UI';

import { moveGroupFocus } from '@/features/search/utils/discoveryKeyboard';

import { notificationIcons } from '@/features/search/__fixtures__/discovery';

export function PreviewNotifications() {
  const { documents, identity } = useDepartmentDocuments();
  const [read, setRead] = useStored<string[]>(
    `v8-notification-read-${identity.role}-${identity.department}`,
    [],
  );
  const notificationCatalog = documents
    .filter((d) => canReadDocument(identity, d) && d.status !== '작성')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((d) => ({
      id: `${d.id}:${d.updatedAt}`,
      group: '최근 소식',
      kind: d.status === '검토' ? '검토 요청' : d.status,
      filter: d.status === '검토' ? '검토 요청' : '확정 · 반려',
      title: `${d.title} · ${d.status === '검토' ? '검토를 기다리고 있어요' : d.status === '반려' ? '보완이 필요해요' : '확정됐어요'}`,
      description: `${departmentName[d.department]} · ${d.author}`,
      time: formatDay(d.updatedAt),
      href: `/documents/${d.id}`,
      action: '문서 보기',
      tone:
        d.status === '검토'
          ? ('review' as const)
          : d.status === '반려'
            ? ('rejected' as const)
            : ('confirmed' as const),
    }));
  const [tab, setTab] = useState('전체');
  const unread = notificationCatalog.filter(
    (item) => !read.includes(item.id),
  ).length;
  const shown = notificationCatalog.filter(
    (item) =>
      tab === '전체' ||
      (tab === '안 읽음' && !read.includes(item.id)) ||
      item.filter === tab,
  );
  return (
    <Workspace title="알림" className="w-full max-w-[1040px] self-center">
      <div className={searchClassNames('notificationHeading')}>
        <div>
          <p>안 읽은 알림 {unread}건</p>
        </div>
        <div>
          <Button
            variant="outline"
            disabled={!unread}
            onClick={() =>
              setRead((current) => [
                ...new Set([
                  ...current,
                  ...notificationCatalog.map((item) => item.id),
                ]),
              ])
            }
          >
            모두 읽음으로 표시
          </Button>
          <Button variant="outline" asChild>
            <Link href="/me?tab=notifications">알림 설정</Link>
          </Button>
        </div>
      </div>
      <div
        className={searchClassNames('discoveryFilterChips notificationFilters')}
        role="group"
        aria-label="알림 유형"
        onKeyDown={moveGroupFocus}
      >
        {['전체', '안 읽음', '검토 요청', '확정 · 반려'].map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {value}
            {value === '안 읽음' && ' ' + unread}
          </button>
        ))}
      </div>
      <section
        className={searchClassNames('notificationList')}
        aria-label="알림 목록"
      >
        {shown.length ? (
          ['최근 소식'].map((group) => {
            const items = shown.filter((item) => item.group === group);
            if (!items.length) return null;
            return (
              <Fragment key={group}>
                <h3>{group}</h3>
                <ul>
                  {items.map((item) => {
                    const Icon = notificationIcons[item.tone];
                    return (
                      <li key={item.id}>
                        <Link
                          className={searchClassNames('notificationRow')}
                          data-read={read.includes(item.id)}
                          href={item.href}
                          onClick={(event) => {
                            if (
                              !setRead((current) => [
                                ...new Set([...current, item.id]),
                              ])
                            )
                              event.preventDefault();
                          }}
                        >
                          <span
                            className={searchClassNames(
                              'notificationIcon ' + item.tone,
                            )}
                          >
                            <Icon size={18} />
                          </span>
                          <div className={searchClassNames('notificationCopy')}>
                            <div>
                              <span
                                className={searchClassNames(
                                  'notificationKind ' + item.tone,
                                )}
                              >
                                {item.kind}
                              </span>
                              <time>{item.time}</time>
                            </div>
                            <h4>{item.title}</h4>
                            <p>{item.description}</p>
                          </div>
                          {item.action && (
                            <span
                              className={searchClassNames(
                                'notificationActionLabel',
                              )}
                            >
                              {item.action}
                            </span>
                          )}
                          <span
                            className={searchClassNames('notificationUnread')}
                            aria-label={
                              read.includes(item.id) ? '읽음' : '읽지 않음'
                            }
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Fragment>
            );
          })
        ) : (
          <div className={searchClassNames('discoveryEmpty')}>
            <Bell size={30} />
            <h2>새 알림이 없어요</h2>
            <p>새로운 소식이 생기면 알려드릴게요.</p>
          </div>
        )}
      </section>
    </Workspace>
  );
}
export function Notifications() {
  const session = useAuthenticatedIdentity();
  const product = useProduct();
  return session ? (
    <NotificationsV2 />
  ) : product ? (
    <ServerNotifications />
  ) : (
    <PreviewNotifications />
  );
}
