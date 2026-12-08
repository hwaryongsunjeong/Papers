import { useRef, type DragEvent, type MouseEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Ellipsis,
  Eye,
  Save,
  Undo2,
  UserRound,
} from 'lucide-react';
import {
  Button,
  Card,
  DropdownMenu,
  DropdownMenuTrigger,
} from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';
import { useCardMotion } from '@/lib/motion/use-card-motion';
import type { BoardCardData, Move } from '../utils/board';
import { BoardMenuContent, BoardMenuItem } from './BoardMenu';
export function BoardCard({
  doc,
  preview,
  dragging,
  onMove,
  onDragStart,
  onDragEnd,
  onNavigate,
}: {
  doc: BoardCardData;
  preview: boolean;
  dragging: boolean;
  onMove: (move: Move) => void;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useCardMotion(ref, dragging);
  return (
    <Card
      ref={ref}
      data-doc-id={doc.id}
      draggable={!!doc.next.length}
      data-dragging={dragging}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="group/card relative min-w-0 shrink-0 gap-2.5 rounded-[18px] border-0 p-[15px] shadow-[0_2px_5px_#18181b05] transition-[box-shadow,border-color] duration-250 ease-[ease] [&:hover]:shadow-[0_9px_24px_#21182112] data-[dragging=true]:opacity-55 motion-reduce:transition-none"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#676774]">
        <span
          className="inline-flex items-center gap-1.5 self-start rounded-[9px] px-2 py-1 text-[11px] font-semibold"
          style={{
            color: `var(--pb-${doc.tone}-fg)`,
            background: `var(--pb-${doc.tone}-bg)`,
          }}
        >
          {doc.label}
        </span>
        <span className="flex items-center gap-1.5">
          {preview && (
            <>
              <i
                data-priority={doc.priority}
                className="size-2 [transform:rotate(45deg)] bg-[#f5bd36] data-[priority=높음]:bg-[#ed4358] data-[priority=낮음]:bg-[#2faa74]"
              />
              {doc.priority}
            </>
          )}
        </span>
      </div>
      <div className="flex [align-items:start] gap-2">
        <Link
          draggable={false}
          onClick={onNavigate}
          aria-label={doc.displayTitle + ' ' + doc.status}
          className={cn(
            'min-h-6 min-w-0 grow text-[14px] leading-[21px] font-semibold text-inherit no-underline! [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-[1] after:rounded-[18px] after:content-[""]',
            !doc.title.trim() && 'min-h-11',
          )}
          href={doc.href}
        >
          {doc.displayTitle}
        </Link>
        {!!doc.next.length && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={doc.displayTitle + ' 상태 변경'}
                className="absolute top-[43px] right-2 z-[3] size-[30px] min-h-[30px] min-w-[30px] bg-white p-0 opacity-0 transition-[opacity,background-color]! duration-120! ease-[ease]! group-hover/card:pointer-events-auto group-hover/card:opacity-100 group-focus-within/card:pointer-events-auto group-focus-within/card:opacity-100 hover:pointer-events-auto hover:opacity-100 data-[state=open]:pointer-events-auto data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
              >
                <Ellipsis />
              </Button>
            </DropdownMenuTrigger>
            <BoardMenuContent>
              {doc.next.map((target) => (
                <BoardMenuItem
                  key={target}
                  onSelect={() => onMove({ id: doc.id, target })}
                >
                  <ArrowRight />
                  {target === '검토대기' ? '검토 요청' : target}
                </BoardMenuItem>
              ))}
            </BoardMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="mt-0 line-clamp-2 text-[11px] leading-[1.65] text-[#777783] [overflow-wrap:anywhere]">
        {doc.summary}
      </p>
      {doc.status === '반려' && (
        <div className="rounded-xl bg-[#fdf1ea] p-3 text-[11px] leading-5 text-[#994016]">
          <b>반려 사유</b>
          <p className="[&:only-of-type]:mt-1">{doc.reason}</p>
        </div>
      )}
      <footer className="mt-0 flex items-center justify-between gap-2 border-0 border-t border-solid border-[#f3f3f5] pt-2.5">
        <div className="flex pl-1 [&>*]:-ml-1 [&>*]:border-2 [&>*]:border-solid [&>*]:border-white">
          {doc.members.map((name) => (
            <UserAvatar key={name} name={name} size="stack" />
          ))}
        </div>
        <span
          className={cn(
            'flex items-center gap-1.5 text-[11px]',
            doc.status === '확정'
              ? 'text-[#8c1d33]'
              : doc.status === '반려'
                ? 'text-[#b45317]'
                : 'text-[#676774]',
          )}
        >
          {doc.status === '확정' ? (
            <Eye size={13} />
          ) : doc.status === '작성한 문서' ? (
            <Save size={13} />
          ) : doc.status === '반려' ? (
            <Undo2 size={13} />
          ) : (
            <UserRound size={13} />
          )}{' '}
          {doc.note}
        </span>
      </footer>
    </Card>
  );
}
