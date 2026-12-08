'use client';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { ActionTooltip as ShellTooltip } from '@/components/common/ActionTooltip';

import {
  House,
  CalendarDays,
  Columns3,
  File,
  Users,
  Search,
  ClipboardList,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';

import Image from 'next/image';
import { logoMark } from '@/components/common/papersLogo';
import Link from 'next/link';

import { Side } from '@/components/common/AppLayout';
import { IdentitySwitcher } from '@/features/department/components/IdentitySwitcher';
import { type NavIcon } from '@/features/department/utils/identity';

function Mark() {
  return <Image {...logoMark} alt="" />;
}
const navIcons: Record<NavIcon, LucideIcon> = {
  home: House,
  calendar: CalendarDays,
  board: Columns3,
  learning: ClipboardList,
  lab: FlaskConical,
  documents: File,
  users: Users,
  search: Search,
};
import type { AppFrameState } from '../hooks/useAppFrame';
import { ShellProfileMenu } from './ShellProfileMenu';
export function ShellSidebar(model: AppFrameState) {
  const {
    product,
    items,
    setPreferredCompact,
    compact,
    opened,
    setOpened,
    isActive,
  } = model;
  return (
    <Side aria-label="사이드바">
      <button
        type="button"
        className={homeClassNames('collapseButton')}
        aria-label={compact ? '사이드바 펼치기' : '사이드바 접기'}
        aria-expanded={!compact}
        onClick={() => {
          setOpened('');
          if (product)
            void product.savePreferences(() => ({ compact: !compact }));
          else setPreferredCompact(!compact);
        }}
      >
        {compact ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>
      <header>
        <Link
          className={homeClassNames('shellLogo')}
          href="/"
          aria-label="Papers 홈"
        >
          <Mark />
          <strong className={homeClassNames('wide')}>Papers</strong>
        </Link>
      </header>
      <IdentitySwitcher
        compact={compact}
        open={opened === 'identity'}
        onOpenChange={(open) => setOpened(open ? 'identity' : '')}
      />
      <div className={homeClassNames('sidebarSeparator')} role="separator" />
      <nav aria-label="주 메뉴">
        {items.map((item) => {
          const Icon = navIcons[item.icon];
          const active = isActive(item.href);
          return (
            <div key={item.id}>
              <ShellTooltip label={item.label} disabled={!compact} side="right">
                <Link
                  href={item.href}
                  aria-label={item.label}
                  className={homeClassNames(
                    active ? 'navitem active' : 'navitem',
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={18} />
                  <span className={homeClassNames('wide')}>{item.label}</span>
                </Link>
              </ShellTooltip>
              {!compact && item.children && (
                <div
                  className="ml-9 grid gap-1 border-l border-white/15 pl-3 pb-2"
                  aria-label="문서 메뉴"
                >
                  {item.children.map((child) => (
                    <Link
                      key={child.href}
                      href={child.href}
                      aria-current={isActive(child.href) ? 'page' : undefined}
                      className="rounded-lg px-3 py-2 text-sm text-white/70 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white"
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <ShellProfileMenu {...model} />
    </Side>
  );
}
