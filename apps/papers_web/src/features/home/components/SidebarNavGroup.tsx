'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { NavItem } from '@/features/department/utils/identity';
import { homeClassNames } from './homeStyles';

export function SidebarNavGroup({
  item,
  Icon,
  compact,
  isActive,
}: {
  item: NavItem;
  Icon: LucideIcon;
  compact: boolean;
  isActive: (href: string) => boolean;
}) {
  const active = item.children?.some((child) => isActive(child.href)) ?? false;
  const [expanded, setExpanded] = useState(active);
  const [floating, setFloating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  const open = () => {
    cancelClose();
    setFloating(true);
  };
  const closeSoon = () => {
    cancelClose();
    timer.current = setTimeout(() => setFloating(false), 160);
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const links = item.children?.map((child) => (
    <Link
      key={child.href}
      href={child.href}
      onClick={() => setFloating(false)}
      aria-current={isActive(child.href) ? 'page' : undefined}
      className={
        compact
          ? 'block rounded-lg px-3 py-2.5 text-sm text-white/75 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white'
          : 'block rounded-lg px-3 py-2 text-sm text-white/70 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white'
      }
    >
      {child.label}
    </Link>
  ));
  if (compact)
    return (
      <Popover open={floating} onOpenChange={setFloating}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={item.label}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') open();
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') closeSoon();
            }}
            className={homeClassNames(active ? 'navitem active' : 'navitem')}
          >
            <Icon size={18} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="right"
          align="start"
          sideOffset={8}
          className="w-48 bg-[#262629] p-2 text-white shadow-xl"
          onPointerEnter={cancelClose}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') closeSoon();
          }}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <p className="px-3 pt-2 pb-1 text-xs font-semibold text-white/45">
            {item.label}
          </p>
          <nav aria-label={`${item.label} 하위 메뉴`}>{links}</nav>
        </PopoverContent>
      </Popover>
    );
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`nav-${item.id}`}
        onClick={() => setExpanded(!expanded)}
        className={homeClassNames(active ? 'navitem active' : 'navitem')}
      >
        <Icon size={18} />
        <span>{item.label}</span>
        <ChevronDown
          size={15}
          className={`ml-auto transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <nav
          id={`nav-${item.id}`}
          aria-label={`${item.label} 하위 메뉴`}
          className="ml-9 grid gap-1 border-l border-white/15 pb-2 pl-3"
        >
          {links}
        </nav>
      )}
    </div>
  );
}
