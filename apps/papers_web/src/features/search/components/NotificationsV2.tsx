'use client';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { searchClassNames } from './searchStyles';
import { useRef, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui';
import { Workspace } from '@/features/workspace/components/UI';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  notificationKey,
  readNotificationsV2,
  markNotificationReadV2,
} from '@/features/documents/api/feeds-v2';
export function useNotificationsV2(unread = false) {
  const session = useAuthenticatedIdentity();
  return useInfiniteQuery({
    queryKey: [...notificationKey, session?.user.id, unread],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readNotificationsV2(unread, pageParam, signal),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: !!session,
    retry: false,
    staleTime: 15000,
    refetchInterval: 30000,
  });
}
const labels = {
  'review-request': '검토 요청',
  approve: '승인',
  reject: '반려',
  comment: '댓글',
};
export function NotificationsV2({
  compact = false,
  onNavigate,
}: {
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const [unread, setUnread] = useState(false);
  const query = useNotificationsV2(unread);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const count = query.data?.pages[0]?.unread_count;
  const mark = async (id: string | null) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await markNotificationReadV2(id, session);
      await client.invalidateQueries({ queryKey: notificationKey });
      setMessage('읽음으로 표시했어요.');
    } catch (error) {
      setError(
        error instanceof Error ? error.message : '알림을 변경하지 못했어요.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const content = (
    <div className="grid min-w-0 gap-4">
      {!compact && (
        <div className={searchClassNames('notificationHeading')}>
          <p className="text-sm text-muted-foreground">
            {query.isError
              ? '알림을 확인하지 못했어요.'
              : count === undefined
                ? '알림을 확인하고 있어요.'
                : `안 읽은 알림 ${count}건`}
          </p>
          <Button
            variant="outline"
            disabled={busy || !count || query.isError}
            onClick={() => void mark(null)}
          >
            모두 읽음으로 표시
          </Button>
        </div>
      )}
      {!compact && (
        <div
          role="group"
          aria-label="알림 필터"
          className={searchClassNames(
            'discoveryFilterChips notificationFilters',
          )}
        >
          {[false, true].map((value) => (
            <Button
              key={String(value)}
              variant={unread === value ? 'default' : 'outline'}
              aria-pressed={unread === value}
              onClick={() => setUnread(value)}
            >
              {value ? '안 읽음' : '전체'}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {message || (query.isPending ? '알림을 불러오는 중…' : '')}
      </p>
      {query.isError ? (
        <div role="alert">
          <p className="text-sm text-destructive">{query.error.message}</p>
          <Button
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            다시 불러오기
          </Button>
        </div>
      ) : (
        <>
          <section
            aria-label="알림 목록"
            className={compact ? '' : searchClassNames('notificationList')}
          >
            <h3 className={compact ? 'sr-only' : undefined}>최근 소식</h3>
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <div
                    data-read={item.read}
                    className={searchClassNames('notificationRow')}
                  >
                    <span
                      className={searchClassNames(
                        'notificationIcon ' +
                          (item.type === 'reject'
                            ? 'rejected'
                            : item.type === 'approve'
                              ? 'confirmed'
                              : item.type === 'comment'
                                ? 'comment'
                                : 'review'),
                      )}
                    >
                      <Bell size={18} />
                    </span>
                    <div className={searchClassNames('notificationCopy')}>
                      <div>
                        <span>{labels[item.type]}</span>
                        <time dateTime={item.created_at}>
                          {new Date(item.created_at).toLocaleString('ko-KR', {
                            timeZone: 'Asia/Seoul',
                          })}
                        </time>
                      </div>
                      <h4>
                        <Link
                          href={'/documents/' + item.document.id}
                          onClick={onNavigate}
                        >
                          {item.document.title}
                        </Link>
                      </h4>
                    </div>
                    {!item.read && (
                      <Button
                        className={searchClassNames('notificationActionLabel')}
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        aria-label={'읽음 표시: ' + item.document.title}
                        onClick={() => void mark(item.id)}
                      >
                        읽음 표시
                      </Button>
                    )}
                    <span
                      aria-hidden
                      className={searchClassNames('notificationUnread')}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>
          {!query.isPending && !items.length && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              알림이 없어요.
            </p>
          )}
        </>
      )}
      {query.hasNextPage && !query.isError && (
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetching ? '불러오는 중…' : '더 보기'}
        </Button>
      )}
    </div>
  );
  return compact ? (
    content
  ) : (
    <Workspace title="알림" className="w-full max-w-[1040px] self-center">
      {content}
    </Workspace>
  );
}
