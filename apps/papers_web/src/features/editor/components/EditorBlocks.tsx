import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function EditorPanel({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-editor-block="panel"
      className={cn(
        'flex items-start gap-3 pt-3 pr-4 pb-3 pl-4 rounded-[10px] w-full [background:#eaf3fb] text-[#2b5378]',
        '[&_>_span]:[flex-shrink:0] [&_>_span]:mt-[7px]',
        '[&_>_div]:[flex:1] [&_>_div]:min-w-0',
        '[&[data-tone=note]]:text-[#6e44e0] [&[data-tone=note]]:[background:#f1ecfe]',
        '[&[data-tone=success]]:text-[#1f8a45] [&[data-tone=success]]:[background:#e8f7ec]',
        '[&[data-tone=warning]]:text-[#b45317] [&[data-tone=warning]]:[background:#fdf1ea]',
        "[[data-workspace][data-view='문서_작성']_.papers-editor_&_>_span]:flex [[data-workspace][data-view='문서_작성']_.papers-editor_&_>_span]:mt-0.5",
        className,
      )}
    />
  );
}

export function EditorColumns({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-editor-block="columns"
      className={cn(
        'w-full grid [grid-template-columns:repeat(2,_minmax(0,_1fr))] gap-4',
        'max-[701px]:[grid-template-columns:minmax(0,_1fr)]',
        '[&[data-ratio=left]]:[grid-template-columns:1fr_2fr]',
        'max-[701px]:[&[data-ratio=left]]:[grid-template-columns:minmax(0,_1fr)]',
        '[&[data-ratio=right]]:[grid-template-columns:2fr_1fr]',
        'max-[701px]:[&[data-ratio=right]]:[grid-template-columns:minmax(0,_1fr)]',
        className,
      )}
    />
  );
}

export function EditorColumn({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-editor-block="column"
      className={cn(
        'min-w-0 pt-3 pr-3 pb-3 pl-3 [border:1px_dashed_var(--pb-border-strong)] rounded-[10px]',
        className,
      )}
    />
  );
}

export function EditorDecision({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-editor-block="decision"
      className={cn(
        'w-full flex gap-2.5 items-baseline pt-3 pr-3 pb-3 pl-3 [border:1px_solid_var(--pb-border)] rounded-[10px]',
        '[&_>_span]:text-white [&_>_span]:bg-primary [&_>_span]:rounded-[5px] [&_>_span]:pt-0.5 [&_>_span]:pr-2 [&_>_span]:pb-0.5 [&_>_span]:pl-2 [&_>_span]:whitespace-nowrap [&_>_span]:text-[length:var(--pb-font-12)]',
        '[&_>_div]:[flex:1] [&_>_div]:min-w-0',
        className,
      )}
    />
  );
}

export function EditorStatus({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-editor-block="status"
      className={cn(
        'inline-flex text-[#9a6700] [background:#fef6e4] pt-[3px] pr-2 pb-[3px] pl-2 rounded-[5px] text-[12px] font-semibold',
        "[&[data-status='검토대기']]:text-[#4a5a6a] [&[data-status='검토대기']]:[background:#eef1f4]",
        "[&[data-status='완료']]:text-[#1f8a45] [&[data-status='완료']]:[background:#e8f7ec]",
        "[&[data-status='반려']]:text-[#b45317] [&[data-status='반려']]:[background:#fdf1ea]",
        '[&_select]:w-auto [&_select]:min-h-7 [&_select]:pt-0 [&_select]:pr-0 [&_select]:pb-0 [&_select]:pl-0 [&_select]:text-[inherit] [&_select]:bg-transparent [&_select]:[border:0] [&_select]:[font:inherit]',
        className,
      )}
    />
  );
}
