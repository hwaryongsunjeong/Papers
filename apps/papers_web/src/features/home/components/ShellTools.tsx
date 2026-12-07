'use client';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { notificationLabels } from '@/features/search/components/ServerDiscovery';

import { useEffect, useRef, useState, type ReactElement } from 'react';
import Link from 'next/link';
import { Popover } from 'radix-ui';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  ArrowUpToLine,
  BarChart3,
  Bell,
  CircleHelp,
  Moon,
  Undo2,
  UserRound,
} from 'lucide-react';
import { OmokChat } from '@/features/home/components/OmokChat';
import { Rail } from '@/features/home/components/styles';
import { useStored } from '@/features/workspace/model/useStored';
import { usePageGuide } from '@/features/home/model/usePageGuide';
import {
  notificationCatalog,
  initialReadNotifications,
} from '@/features/workspace/model/notificationCatalog';

export function ShellTooltip({
  label,
  children,
  disabled = false,
  side = 'left',
}: {
  label: string;
  children: ReactElement;
  disabled?: boolean;
  side?: 'left' | 'right';
}) {
  if (disabled) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={18}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

const notices = [0, 1, 3].map((id, index) => {
  const item = notificationCatalog.find((notice) => notice.id === id)!;
  return {
    ...item,
    title: item.previewTitle,
    icon: [UserRound, BarChart3, Undo2][index],
  };
});

export function ShellTools({
  base,
  sample,
  scrollToTop,
}: {
  base: string;
  sample: boolean;
  scrollToTop: () => void;
}) {
  const product = useProduct();
  const [read, markRead] = useStored<number[]>(
    'read',
    initialReadNotifications,
  );
  const startGuide = usePageGuide();
  const [chat, setChat] = useState(false);
  const [toast, setToast] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const unread = product
    ? product.notifications.filter((n) => !n.readAt).length
    : sample
      ? [0, 1, 2, 3, 4, 5].filter((id) => !read.includes(id)).length
      : 0;
  function showComingSoon() {
    setToast(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(false), 2500);
  }
  return (
    <>
      <Rail aria-label="도구">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              className="tool notificationTool"
              aria-label="알림"
              data-unread={unread > 0}
            >
              <Bell size={19} />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className="pb-shell-notifications"
              side="left"
              align="start"
              sideOffset={18}
              collisionPadding={12}
              role="region"
              aria-label="알림 미리보기"
            >
              <header>
                <strong>알림</strong>
                <span>읽지 않음 {unread}</span>
              </header>
              {product?.notifications.length ? (
                product.notifications
                  .slice()
                  .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                  .slice(0, 5)
                  .map((n) => (
                    <Link
                      key={n.id}
                      href="/notifications"
                      className="notificationPreviewRow"
                      data-read={!!n.readAt}
                    >
                      <span className="notificationPreviewIcon">
                        <Bell size={17} />
                      </span>
                      <span className="notificationPreviewCopy">
                        <small>{notificationLabels[n.kind]}</small>
                        <b>{n.title || '제목 없음'}</b>
                      </span>
                    </Link>
                  ))
              ) : sample ? (
                notices.map(
                  ({ id, kind, title, time, href, icon: Icon, tone }) => (
                    <Link
                      key={id}
                      href={href}
                      className="notificationPreviewRow"
                      data-read={read.includes(id)}
                      onClick={() =>
                        markRead((current) => [...new Set([...current, id])])
                      }
                    >
                      <span className={'notificationPreviewIcon ' + tone}>
                        <Icon size={17} />
                      </span>
                      <span className="notificationPreviewCopy">
                        <span className="notificationPreviewHeading">
                          <small>{kind}</small>
                          <time>{time}</time>
                        </span>
                        <b>{title}</b>
                      </span>
                    </Link>
                  ),
                )
              ) : (
                <p className="notificationPreviewEmpty">새 알림이 없어요</p>
              )}
              <Link className="allNotifications" href="/notifications">
                모든 알림 보기
              </Link>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <ShellTooltip label="오목이 AI 챗봇">
          <button
            type="button"
            className="tool brand"
            onClick={() => setChat(true)}
            aria-label="오목이 AI 챗봇"
          >
            <span className="mascot" aria-hidden />
          </button>
        </ShellTooltip>
        <ShellTooltip label="알아보기">
          <button
            className="tool"
            type="button"
            aria-label="알아보기"
            onClick={startGuide}
          >
            <CircleHelp size={18} />
          </button>
        </ShellTooltip>
        <ShellTooltip label="테마 변경">
          <button
            className="tool"
            type="button"
            aria-label="테마 변경"
            onClick={showComingSoon}
          >
            <Moon size={18} />
          </button>
        </ShellTooltip>

        <button
          className="toTop"
          type="button"
          aria-label="맨 위로"
          onClick={scrollToTop}
        >
          <ArrowUpToLine size={18} />
        </button>
      </Rail>
      <OmokChat
        key={base}
        open={chat}
        onClose={() => setChat(false)}
        space={base}
      />
      {toast && (
        <div className="pb-shell-toast" role="status">
          준비 중이에요
        </div>
      )}
    </>
  );
}
