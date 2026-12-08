import type { ReactNode, DragEvent } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Ellipsis, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { BoardMenuContent, BoardMenuItem } from './BoardMenu';
const laneButton =
  'size-7 min-h-[38px] min-w-7 flex-none border-0 bg-transparent! p-0 shadow-none';
export function BoardLane({
  status,
  tone,
  count,
  collapsed,
  sorted,
  highlighted,
  onCollapse,
  onSort,
  onDragOver,
  onDrop,
  createHref,
  empty,
  children,
}: {
  status: string;
  tone: string;
  count: number;
  collapsed: boolean;
  sorted: boolean;
  highlighted: boolean;
  onCollapse: () => void;
  onSort: () => void;
  onDragOver?: (event: DragEvent<HTMLElement>) => void;
  onDrop?: (event: DragEvent<HTMLElement>) => void;
  createHref?: string;
  empty: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={status}
      data-lane={status}
      className={cn(
        'flex h-full min-h-0 flex-col rounded-[22px] bg-[#f5f5f7] p-3',
        highlighted && 'ring-2 ring-primary',
      )}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <header
        className={cn(
          'sticky top-0 z-[2] mb-2.5 flex min-h-10 flex-none items-center gap-2 bg-[#f5f5f7]',
          collapsed && 'flex-col gap-[18px]',
        )}
      >
        <i
          className={cn('size-[9px] flex-none rounded-full bg-current', tone)}
        />
        <h2
          className={cn(
            'm-0 text-[13px] whitespace-nowrap',
            collapsed && '[writing-mode:vertical-rl]',
          )}
        >
          {status}
        </h2>
        <Badge
          variant="secondary"
          className="size-[26px] min-w-[26px] justify-center rounded-full border-0 bg-white p-0 text-[11px] leading-[var(--text-xs--line-height)]"
        >
          {count}
        </Badge>
        <Button
          variant="ghost"
          size="icon"
          className={cn(laneButton, !collapsed && 'ml-auto')}
          aria-label={status + (collapsed ? ' 펼치기' : ' 접기')}
          onClick={onCollapse}
        >
          {collapsed ? <ChevronRight /> : <ChevronLeft />}
        </Button>
        {!collapsed && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={laneButton}
                aria-label={status + ' 메뉴'}
              >
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <BoardMenuContent>
              <BoardMenuItem onSelect={onSort}>
                {sorted ? '기본 순서로 보기' : '제목순으로 보기'}
              </BoardMenuItem>
            </BoardMenuContent>
          </DropdownMenu>
        )}
      </header>
      {!collapsed && (
        <div className="flex min-h-0 flex-col gap-2.5 overflow-y-auto pb-[3px] [&>*]:shrink-0">
          {createHref && (
            <Button variant="outline" asChild>
              <Link href={createHref}>
                <Plus />새 보고서
              </Link>
            </Button>
          )}
          {children}
          {!count && (
            <p className="rounded-lg border border-dashed border-border py-5 text-center text-xs text-muted-foreground">
              {empty}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
