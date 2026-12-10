'use client';
import { gsap } from 'gsap';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { ActionTooltip as ShellTooltip } from '@/components/common/ActionTooltip';
import { useProduct } from '@/providers/ProductProvider';
import { notificationLabels } from '@/features/search/components/ServerDiscovery';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Popover } from 'radix-ui';

import {
  ArrowUpToLine,
  BarChart3,
  Bell,
  CalendarDays,
  CircleHelp,
  Moon,
  Undo2,
  UserRound,
} from 'lucide-react';
import { OmokChat } from '@/features/assistant/components/OmokChat';
import { CalendarToolPanel } from './CalendarToolPanel';
import { Rail } from '@/components/common/AppLayout';
import { useStored } from '@/features/workspace/hooks/useStored';
import { usePageGuide } from '@/features/home/hooks/usePageGuide';
import {
  notificationCatalog,
  initialReadNotifications,
} from '@/features/workspace/utils/notificationCatalog';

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
  const [calendar, setCalendar] = useState(false);
  const [toast, setToast] = useState(false);
  const toastRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!toast || !toastRef.current) return;
    const element = toastRef.current;
    gsap.fromTo(
      element,
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 0.18,
      },
    );
    return () => gsap.killTweensOf(element);
  }, [toast]);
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
    if (toastRef.current) {
      gsap.killTweensOf(toastRef.current);
      gsap.set(toastRef.current, { opacity: 1, y: 0 });
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!toastRef.current) return;
      gsap.to(toastRef.current, {
        y: 8,
        opacity: 0,
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0
          : 0.2,
        onComplete: () => setToast(false),
      });
    }, 2500);
  }
  return (
    <>
      <Rail aria-label="도구">
        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              className={homeClassNames('tool notificationTool')}
              aria-label="알림"
              data-unread={unread > 0}
            >
              <Bell size={19} />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              className={homeClassNames('shellNotifications')}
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
                      className={homeClassNames('notificationPreviewRow')}
                      data-read={!!n.readAt}
                    >
                      <span
                        className={homeClassNames('notificationPreviewIcon')}
                      >
                        <Bell size={17} />
                      </span>
                      <span
                        className={homeClassNames('notificationPreviewCopy')}
                      >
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
                      className={homeClassNames('notificationPreviewRow')}
                      data-read={read.includes(id)}
                      onClick={() =>
                        markRead((current) => [...new Set([...current, id])])
                      }
                    >
                      <span
                        className={homeClassNames(
                          'notificationPreviewIcon ' + tone,
                        )}
                      >
                        <Icon size={17} />
                      </span>
                      <span
                        className={homeClassNames('notificationPreviewCopy')}
                      >
                        <span
                          className={homeClassNames(
                            'notificationPreviewHeading',
                          )}
                        >
                          <small>{kind}</small>
                          <time>{time}</time>
                        </span>
                        <b>{title}</b>
                      </span>
                    </Link>
                  ),
                )
              ) : (
                <p className={homeClassNames('notificationPreviewEmpty')}>
                  새 알림이 없어요
                </p>
              )}
              <Link
                className={homeClassNames('allNotifications')}
                href="/notifications"
              >
                모든 알림 보기
              </Link>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
        <ShellTooltip label="캘린더">
          <button
            type="button"
            className={homeClassNames('tool') + ' text-white/80'}
            aria-label="캘린더"
            aria-haspopup="dialog"
            aria-expanded={calendar}
            onClick={() => setCalendar(true)}
          >
            <CalendarDays size={19} />
          </button>
        </ShellTooltip>
        <ShellTooltip label="알아보기">
          <button
            className={homeClassNames('tool')}
            type="button"
            aria-label="알아보기"
            onClick={startGuide}
          >
            <CircleHelp size={18} />
          </button>
        </ShellTooltip>
        <ShellTooltip label="테마 변경">
          <button
            className={homeClassNames('tool')}
            type="button"
            aria-label="테마 변경"
            onClick={showComingSoon}
          >
            <Moon size={18} />
          </button>
        </ShellTooltip>

        <ShellTooltip label="오목이 AI 챗봇">
          <button
            type="button"
            className={homeClassNames('tool brand')}
            onClick={() => setChat(true)}
            aria-label="오목이 AI 챗봇"
          >
            <span className={homeClassNames('mascot')} aria-hidden />
          </button>
        </ShellTooltip>

        <button
          className={homeClassNames('toTop')}
          type="button"
          aria-label="맨 위로"
          onClick={scrollToTop}
        >
          <ArrowUpToLine size={18} />
        </button>
      </Rail>
      <CalendarToolPanel
        open={calendar}
        onOpenChange={setCalendar}
        sample={sample}
      />
      <OmokChat
        key={base}
        open={chat}
        onClose={() => setChat(false)}
        space={base}
      />
      {toast && (
        <div
          ref={toastRef}
          style={{ animation: 'none' }}
          className={homeClassNames('shellToast')}
          role="status"
        >
          준비 중이에요
        </div>
      )}
    </>
  );
}
