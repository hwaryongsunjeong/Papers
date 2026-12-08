import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function WorkspacePreview({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-gallery-card]_&.preview]:h-34 [[data-gallery-card]_&.preview]:[background:#f5f5f7] [[data-gallery-card]_&.preview]:grid [[data-gallery-card]_&.preview]:[place-items:end_center] [[data-gallery-card]_&.preview]:overflow-hidden [[data-gallery-card]_&.preview]:pt-5.5 [[data-gallery-card]_&.preview]:pr-3.5 [[data-gallery-card]_&.preview]:pb-0 [[data-gallery-card]_&.preview]:pl-3.5',
        '[[data-workspace]_.gallery.blocks_&.preview]:h-36.5 [[data-workspace]_.gallery.blocks_&.preview]:place-items-center',
        className,
      )}
    />
  );
}

export function WorkspaceSnippet({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-gallery-card]_&.snippet]:self-center [[data-gallery-card]_&.snippet]:w-full [[data-gallery-card]_&.snippet]:flex [[data-gallery-card]_&.snippet]:gap-2 [[data-gallery-card]_&.snippet]:items-center [[data-gallery-card]_&.snippet]:pt-3 [[data-gallery-card]_&.snippet]:pr-3 [[data-gallery-card]_&.snippet]:pb-3 [[data-gallery-card]_&.snippet]:pl-3 [[data-gallery-card]_&.snippet]:rounded-[6px] [[data-gallery-card]_&.snippet]:text-[length:var(--pb-font-12)]',
        '[[data-workspace]_.gallery.blocks_&.snippet]:text-[length:var(--pb-font-13)] [[data-workspace]_.gallery.blocks_&.snippet]:pt-3.5 [[data-workspace]_.gallery.blocks_&.snippet]:pr-3.5 [[data-workspace]_.gallery.blocks_&.snippet]:pb-3.5 [[data-workspace]_.gallery.blocks_&.snippet]:pl-3.5',
        className,
      )}
    />
  );
}

export function WorkspaceGalleryCardTile({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      data-gallery-card
      className={cn(
        '[&_footer]:pt-3.5 [&_footer]:pr-4 [&_footer]:pb-3.5 [&_footer]:pl-4 [&_footer]:grid [&_footer]:justify-items-start [&_footer]:gap-1.5',
        className,
      )}
    />
  );
}

export function WorkspaceNewTemplate({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.newTemplate]:min-h-40 in-[[data-workspace]]:[&.newTemplate]:border-dashed in-[[data-workspace]]:[&.newTemplate]:font-bold',
        '[[data-workspace]_.gallery_&.newTemplate]:h-full',
        className,
      )}
    />
  );
}

export function WorkspaceGallery({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.gallery]:grid in-[[data-workspace]]:[&.gallery]:gap-5',
        className,
      )}
    />
  );
}

export function WorkspaceTemplates({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-workspace]_.gallery&.templates]:[grid-template-columns:repeat(5,_minmax(0,_1fr))]',
        'max-[451px]:[[data-workspace]_.gallery&.templates]:[grid-template-columns:1fr]',
        'min-[451px]:max-[701px]:[[data-workspace]_.gallery&.templates]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]',
        'min-[701px]:max-[1251px]:[[data-workspace]_.gallery&.templates]:[grid-template-columns:repeat(3,_minmax(0,_1fr))]',
        className,
      )}
    />
  );
}

export function WorkspaceBlocks({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-workspace]_.gallery&.blocks]:[grid-template-columns:repeat(3,_minmax(0,_1fr))]',
        'max-[451px]:[[data-workspace]_.gallery&.blocks]:[grid-template-columns:1fr]',
        'min-[451px]:max-[701px]:[[data-workspace]_.gallery&.blocks]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]',
        className,
      )}
    />
  );
}

export function WorkspaceBlockLabels({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.blockLabels]:flex in-[[data-workspace]]:[&.blockLabels]:items-center in-[[data-workspace]]:[&.blockLabels]:gap-2.5',
        'in-[[data-workspace]]:[&.blockLabels_span]:pt-1 in-[[data-workspace]]:[&.blockLabels_span]:pr-[9px] in-[[data-workspace]]:[&.blockLabels_span]:pb-1 in-[[data-workspace]]:[&.blockLabels_span]:pl-[9px] in-[[data-workspace]]:[&.blockLabels_span]:rounded-[99px] in-[[data-workspace]]:[&.blockLabels_span]:text-[11px]',
        className,
      )}
    />
  );
}

export function WorkspaceMiniColumns({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.miniColumns]:flex in-[[data-workspace]]:[&.miniColumns]:items-center in-[[data-workspace]]:[&.miniColumns]:gap-2.5 in-[[data-workspace]]:[&.miniColumns]:w-full',
        'in-[[data-workspace]]:[&.miniColumns_i]:[flex:1] in-[[data-workspace]]:[&.miniColumns_i]:h-7.5 in-[[data-workspace]]:[&.miniColumns_i]:[background:repeating-linear-gradient(white_0_5px,_#e4e4e7_5px_7px)] in-[[data-workspace]]:[&.miniColumns_i]:[border:6px_solid_white]',
        className,
      )}
    />
  );
}

export function WorkspaceBlockTasks({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.blockTasks]:text-[12px] in-[[data-workspace]]:[&.blockTasks]:leading-[1.8]',
        className,
      )}
    />
  );
}

export function WorkspaceMiniCode({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.miniCode]:text-[12px] in-[[data-workspace]]:[&.miniCode]:leading-[1.8] in-[[data-workspace]]:[&.miniCode]:bg-foreground in-[[data-workspace]]:[&.miniCode]:text-white in-[[data-workspace]]:[&.miniCode]:rounded-[8px] in-[[data-workspace]]:[&.miniCode]:w-full in-[[data-workspace]]:[&.miniCode]:pt-3 in-[[data-workspace]]:[&.miniCode]:pr-3 in-[[data-workspace]]:[&.miniCode]:pb-3 in-[[data-workspace]]:[&.miniCode]:pl-3',
        className,
      )}
    />
  );
}

export function WorkspaceMiniTable({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.miniTable]:text-[12px] in-[[data-workspace]]:[&.miniTable]:leading-[1.8]',
        '[[data-workspace]_.gallery_&.miniTable]:bg-white [[data-workspace]_.gallery_&.miniTable]:border-collapse',
        '[[data-workspace]_.gallery_&.miniTable_:is(th,_td)]:pt-0.5 [[data-workspace]_.gallery_&.miniTable_:is(th,_td)]:pr-2 [[data-workspace]_.gallery_&.miniTable_:is(th,_td)]:pb-0.5 [[data-workspace]_.gallery_&.miniTable_:is(th,_td)]:pl-2',
        className,
      )}
    />
  );
}

export function WorkspaceAuthoredThumb({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[.writeHoverPreview_&.authoredThumb]:h-65 [.writeHoverPreview_&.authoredThumb]:[background:#f7f7f9]',
        className,
      )}
    />
  );
}
