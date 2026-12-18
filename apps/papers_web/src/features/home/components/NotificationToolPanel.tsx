'use client';
import Link from 'next/link';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  NotificationsV2,
  useNotificationsV2,
} from '@/features/search/components/NotificationsV2';
import { ArrowUpRight, BarChart3, Bell, Undo2, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useProduct } from '@/providers/ProductProvider';
import { notificationLabels } from '@/features/search/components/ServerDiscovery';
import { useStored } from '@/features/workspace/hooks/useStored';
import {
  initialReadNotifications,
  notificationCatalog,
} from '@/features/workspace/utils/notificationCatalog';
import { ToolPanelHeader } from './ToolPanel';

const sampleNotices = [0, 1, 3].map((id, index) => {
  const item = notificationCatalog.find((notice) => notice.id === id)!;
  return {
    ...item,
    title: item.previewTitle,
    icon: [UserRound, BarChart3, Undo2][index],
  };
});

const toneClass: Record<string, string> = {
  review: 'bg-[#eef1f4] text-[#4a5a6a]',
  report: 'bg-[#f6e7ea] text-[#7a1f2e]',
  rejected: 'bg-[#fdf1ea] text-[#b45317]',
};

const row =
  'flex items-center gap-2.5 rounded-[10px] bg-white p-3 text-inherit no-underline transition-colors hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-primary data-[read=true]:bg-white/55';
const icon =
  'grid size-8 flex-none place-items-center rounded-full bg-[#eef0f3] text-[#4a5a6a]';

/** 읽지 않은 알림 수. 레일의 빨간 점과 패널 머리가 같은 값을 쓴다. */
export function useUnreadCount(sample: boolean) {
  const product = useProduct();
  const [read] = useStored<number[]>('read', initialReadNotifications);
  const session = useAuthenticatedIdentity();
  const notifications = useNotificationsV2();
  if (session)
    return notifications.isError
      ? 0
      : (notifications.data?.pages[0]?.unread_count ?? 0);
  if (product) return product.notifications.filter((n) => !n.readAt).length;
  return sample
    ? [0, 1, 2, 3, 4, 5].filter((id) => !read.includes(id)).length
    : 0;
}

export function NotificationToolPanel(props: {
  sample: boolean;
  onClose: () => void;
}) {
  const session = useAuthenticatedIdentity();
  const unread = useUnreadCount(props.sample);
  if (!session) return <PreviewNotificationToolPanel {...props} />;
  return (
    <>
      <ToolPanelHeader
        icon={<Bell size={17} />}
        title="알림"
        aside={
          <span className="text-xs text-muted-foreground">
            읽지 않음 {unread}
          </span>
        }
        onClose={props.onClose}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <NotificationsV2 compact onNavigate={props.onClose} />
      </div>
      <Link
        href="/notifications"
        onClick={props.onClose}
        className="mx-5 mb-5 flex items-center justify-center gap-1 rounded-lg bg-background px-3 py-3 text-sm font-medium text-primary no-underline visited:text-primary hover:underline"
      >
        모든 알림 보기 <ArrowUpRight size={15} aria-hidden />
      </Link>
    </>
  );
}
function PreviewNotificationToolPanel({
  sample,
  onClose,
}: {
  sample: boolean;
  onClose: () => void;
}) {
  const product = useProduct();
  const [read, markRead] = useStored<number[]>(
    'read',
    initialReadNotifications,
  );
  const unread = useUnreadCount(sample);
  return (
    <>
      <ToolPanelHeader
        icon={<Bell size={17} />}
        title="알림"
        aside={
          <span className="text-xs text-muted-foreground">
            읽지 않음 {unread}
          </span>
        }
        onClose={onClose}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-5 pb-4 [&_b]:text-sm [&_b]:leading-[19px] [&_b]:font-medium [&_b]:[overflow-wrap:anywhere] [&_small]:text-xs [&_small]:text-muted-foreground [&_time]:text-xs [&_time]:text-muted-foreground">
        {product?.notifications.length ? (
          product.notifications
            .slice()
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .slice(0, 20)
            .map((n) => (
              <Link
                key={n.id}
                href="/notifications"
                className={row}
                data-read={!!n.readAt}
                onClick={onClose}
              >
                <span className={icon}>
                  <Bell size={17} />
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <small>{notificationLabels[n.kind]}</small>
                  <b>{n.title || '제목 없음'}</b>
                </span>
              </Link>
            ))
        ) : sample ? (
          sampleNotices.map(
            ({ id, kind, title, time, href, icon: Icon, tone }) => (
              <Link
                key={id}
                href={href}
                className={row}
                data-read={read.includes(id)}
                onClick={() => {
                  markRead((current) => [...new Set([...current, id])]);
                  onClose();
                }}
              >
                <span className={cn(icon, toneClass[tone])}>
                  <Icon size={17} />
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="flex items-center justify-between gap-3">
                    <small>{kind}</small>
                    <time className="ml-auto whitespace-nowrap">{time}</time>
                  </span>
                  <b>{title}</b>
                </span>
              </Link>
            ),
          )
        ) : (
          <p className="m-0 rounded-[10px] bg-white/60 px-4 py-7 text-center text-sm text-muted-foreground">
            새 알림이 없어요
          </p>
        )}
      </div>
      <Link
        href="/notifications"
        onClick={onClose}
        className="mx-5 mb-5 flex shrink-0 items-center justify-between border-t border-black/[0.07] pt-4 text-xs font-medium text-primary no-underline"
      >
        모든 알림 보기 <ArrowUpRight size={15} aria-hidden />
        <ArrowUpRight size={15} />
      </Link>
    </>
  );
}
