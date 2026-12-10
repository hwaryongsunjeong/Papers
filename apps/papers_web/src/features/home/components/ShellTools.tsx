'use client';
import { gsap } from 'gsap';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { ActionTooltip as ShellTooltip } from '@/components/common/ActionTooltip';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  ArrowUpToLine,
  Bell,
  CalendarDays,
  CircleHelp,
  Moon,
} from 'lucide-react';
import { OmokChat } from '@/features/assistant/components/OmokChat';
import { CalendarToolPanel } from './CalendarToolPanel';
import { Rail } from '@/components/common/AppLayout';
import { usePageGuide } from '@/features/home/hooks/usePageGuide';
import {
  useToolPanel,
  type ToolPanelModel,
} from '@/features/home/hooks/useToolPanel';
import { toolLabels, type ToolId } from '@/features/home/utils/toolPanel';
import { ToolPanel, toolPanelId } from './ToolPanel';
import { NotificationToolPanel, useUnreadCount } from './NotificationToolPanel';

export function ShellTools({
  base,
  sample,
  scrollToTop,
}: {
  base: string;
  sample: boolean;
  scrollToTop: () => void;
}) {
  const panel = useToolPanel()!;
  const unread = useUnreadCount(sample);
  const startGuide = usePageGuide();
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
        <RailTool
          tool="notifications"
          panel={panel}
          className="notificationTool"
          data-unread={unread > 0}
        >
          <Bell size={19} />
        </RailTool>
        <RailTool tool="calendar" panel={panel} className="text-white/80">
          <CalendarDays size={19} />
        </RailTool>
        <RailTool tool="chat" panel={panel} className="brand">
          <span className={homeClassNames('mascot')} aria-hidden />
        </RailTool>

        {/* 패널을 열지 않는 보조 도구는 맨 위로 버튼 위에 따로 모은다. */}
        <div className="mt-auto flex flex-col items-center gap-3">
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
          <button
            className={homeClassNames('toTop')}
            type="button"
            aria-label="맨 위로"
            onClick={scrollToTop}
          >
            <ArrowUpToLine size={18} />
          </button>
        </div>
      </Rail>
      <ToolPanel
        tool={panel.tool}
        open={panel.open}
        onClose={panel.close}
        onExited={panel.exited}
      >
        {panel.tool === 'notifications' && (
          <NotificationToolPanel sample={sample} onClose={panel.close} />
        )}
        {panel.tool === 'calendar' && (
          <CalendarToolPanel sample={sample} onClose={panel.close} />
        )}
        {panel.tool === 'chat' && (
          <OmokChat key={base} space={base} onClose={panel.close} />
        )}
      </ToolPanel>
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

/** 레일에서 패널을 여닫는 버튼. 열린 도구는 aria-expanded로 표시한다. */
function RailTool({
  tool,
  panel,
  className,
  children,
  ...props
}: {
  tool: ToolId;
  panel: ToolPanelModel;
  className?: string;
  children: ReactNode;
  'data-unread'?: boolean;
}) {
  const label = toolLabels[tool];
  return (
    <ShellTooltip label={label}>
      <button
        {...props}
        type="button"
        className={homeClassNames('tool ' + (className ?? ''))}
        aria-label={label}
        aria-controls={toolPanelId}
        aria-expanded={panel.open && panel.tool === tool}
        data-tool={tool}
        onClick={() => panel.toggle(tool)}
        onKeyDown={(event) => {
          // 레일에 포커스가 있어도 Escape로 열린 패널을 닫는다.
          if (event.key === 'Escape' && panel.open) panel.close();
        }}
      >
        {children}
      </button>
    </ShellTooltip>
  );
}
