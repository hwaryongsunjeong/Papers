import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function EditorTemplateFilters({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:flex in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:gap-2.5 in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:flex-wrap in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:mt-3.5 in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:mr-0 in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:mb-3.5 in-[[data-view='문서_작성']]:[&.writeTemplateFilters]:ml-0",
        "in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:flex in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:items-center in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:gap-1.5 in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:pt-[5px] in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:pr-3 in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:pb-[5px] in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:pl-3 in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:min-h-8.5 in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:[border:1px_solid_var(--pb-border)] in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:rounded-[999px] in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:bg-white in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:text-[13px] in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button]:font-medium",
        "in-[[data-view='문서_작성']]:[&_button[aria-pressed='true']]:bg-foreground in-[[data-view='문서_작성']]:[&_button[aria-pressed='true']]:text-white",
        "in-[[data-view='문서_작성']]:[&.writeTemplateFilters_button_span]:text-[#a1a1aa]",
        className,
      )}
    />
  );
}

export function EditorTemplateGroups({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:flex in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:items-center in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:gap-2 in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:mt-6 in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:mr-1 in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:mb-2 in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:ml-1 in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3]:text-[11px]",
        "in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3_small]:text-[11px] in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3_small]:text-[#a1a1aa] in-[[data-view='문서_작성']]:[&.writeTemplateGroups_section_>_h3_small]:font-normal",
        'min-[1101px]:[flex:1] min-[1101px]:min-h-0 min-[1101px]:overflow-auto',
        className,
      )}
    />
  );
}

export function EditorTemplateRow({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeTemplateRow]:w-full in-[[data-view='문서_작성']]:[&.writeTemplateRow]:flex in-[[data-view='문서_작성']]:[&.writeTemplateRow]:items-center in-[[data-view='문서_작성']]:[&.writeTemplateRow]:text-left in-[[data-view='문서_작성']]:[&.writeTemplateRow]:gap-3 in-[[data-view='문서_작성']]:[&.writeTemplateRow]:pt-2.5 in-[[data-view='문서_작성']]:[&.writeTemplateRow]:pr-3 in-[[data-view='문서_작성']]:[&.writeTemplateRow]:pb-2.5 in-[[data-view='문서_작성']]:[&.writeTemplateRow]:pl-3 in-[[data-view='문서_작성']]:[&.writeTemplateRow]:[border:0] in-[[data-view='문서_작성']]:[&.writeTemplateRow]:rounded-[14px] in-[[data-view='문서_작성']]:[&.writeTemplateRow]:bg-transparent in-[[data-view='문서_작성']]:[&.writeTemplateRow]:min-h-17.5",
        "in-[[data-view='문서_작성']]:[&.writeTemplateRow:hover]:bg-muted",
        "in-[[data-view='문서_작성']]:[&.writeTemplateRow_>_span:nth-child(2)]:[flex:1] in-[[data-view='문서_작성']]:[&.writeTemplateRow_>_span:nth-child(2)]:min-w-0",
        "in-[[data-view='문서_작성']]:[&.writeTemplateRow_strong]:block in-[[data-view='문서_작성']]:[&.writeTemplateRow_strong]:text-[13px] in-[[data-view='문서_작성']]:[&.writeTemplateRow_strong]:font-bold in-[[data-view='문서_작성']]:[&.writeTemplateRow_strong]:leading-[1.4]",
        "in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:[display:-webkit-box] in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:[-webkit-line-clamp:2] in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:[-webkit-box-orient:vertical] in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:overflow-hidden in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:text-muted-foreground in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:text-[11px] in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:font-normal in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:leading-[1.5] in-[[data-view='문서_작성']]:[&.writeTemplateRow_small]:mt-0.5",
        className,
      )}
    />
  );
}

export function EditorTemplateIcon({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:grid in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:place-items-center in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:w-11 in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:h-11 in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:[flex:0_0_44px] in-[[data-view='문서_작성']]:[&.writeTemplateIcon]:rounded-[12px]",
        className,
      )}
    />
  );
}

export function EditorApplied({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeApplied]:text-[11px] in-[[data-view='문서_작성']]:[&.writeApplied]:text-primary in-[[data-view='문서_작성']]:[&.writeApplied]:whitespace-nowrap",
        className,
      )}
    />
  );
}

export function EditorTemplatePreview({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:absolute in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:top-2 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:right-[calc(100%_+_16px)] in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:w-95 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:pt-4.5 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:pr-4.5 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:pb-4.5 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:pl-4.5 in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:bg-white in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:rounded-[18px] in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:[box-shadow:0_14px_35px_#18181b33] in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:z-[20] in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:pointer-events-none",
        "max-[1101px]:in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:top-[115px] max-[1101px]:in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:right-6 max-[1101px]:in-[[data-view='문서_작성']]:[&.writeTemplatePreview]:w-[min(380px,_calc(100%_-_48px))]",
        "in-[[data-view='문서_작성']]:[&.writeTemplatePreview_>_div:first-child]:flex in-[[data-view='문서_작성']]:[&.writeTemplatePreview_>_div:first-child]:items-center in-[[data-view='문서_작성']]:[&.writeTemplatePreview_>_div:first-child]:gap-2 in-[[data-view='문서_작성']]:[&.writeTemplatePreview_>_div:first-child]:mb-3",
        "in-[[data-view='문서_작성']]:[&.writeTemplatePreview_small]:text-[11px] in-[[data-view='문서_작성']]:[&.writeTemplatePreview_small]:text-[#a1a1aa]",
        className,
      )}
    />
  );
}

export function EditorPreviewSheet({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet]:pt-3.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet]:pr-3.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet]:pb-3.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet]:pl-3.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet]:bg-muted in-[[data-view='문서_작성']]:[&.writePreviewSheet]:rounded-[14px]",
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:pt-5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:pr-5.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:pb-5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:pl-5.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:bg-white in-[[data-view='문서_작성']]:[&.writePreviewSheet_article]:rounded-[12px]",
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet_h3]:text-[16px] in-[[data-view='문서_작성']]:[&.writePreviewSheet_h3]:mt-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h3]:mr-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h3]:mb-2.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h3]:ml-0",
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet_h4]:mt-3 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h4]:mr-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h4]:mb-1.5 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h4]:ml-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_h4]:text-[11px]",
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:block in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:h-[5px] in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:rounded-[8px] in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:[background:#e4e4e7] in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:mt-[5px] in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:mr-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:mb-[5px] in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:ml-0 in-[[data-view='문서_작성']]:[&.writePreviewSheet_i]:w-[94%]",
        "in-[[data-view='문서_작성']]:[&.writePreviewSheet_i:last-child]:w-[68%]",
        '[.writeHoverPreview_&.writePreviewSheet]:rounded-[8px] [.writeHoverPreview_&.writePreviewSheet]:overflow-hidden',
        className,
      )}
    />
  );
}

export function EditorBlockChoices({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeBlockChoices]:grid in-[[data-view='문서_작성']]:[&.writeBlockChoices]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] in-[[data-view='문서_작성']]:[&.writeBlockChoices]:gap-2",
        "in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:min-h-11 in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:pt-2.5 in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:pr-[13px] in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:pb-2.5 in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:pl-[13px] in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:flex in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:items-center in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:justify-start in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:gap-2.5 in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:[border:1px_solid_var(--pb-border-subtle)] in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:rounded-[12px] in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:text-[12px] in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:font-medium in-[[data-view='문서_작성']]:[&.writeBlockChoices_button]:bg-white",
        "in-[[data-view='문서_작성']]:[&.writeBlockChoices_svg]:[flex-shrink:0] in-[[data-view='문서_작성']]:[&.writeBlockChoices_svg]:text-primary",
        'min-[1101px]:[flex:1] min-[1101px]:min-h-0 min-[1101px]:overflow-auto',
        className,
      )}
    />
  );
}

export function EditorBlockPreviewLink({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:block in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:text-center in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:text-[var(--pb-text-tertiary)] in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:text-[12px] in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:font-semibold in-[[data-view='문서_작성']]:[&.writeBlockPreviewLink]:mt-5",
        className,
      )}
    />
  );
}

export function EditorTemplateLabel({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writeTemplateLabel]:inline-flex in-[[data-workspace]]:[&.writeTemplateLabel]:pt-1 in-[[data-workspace]]:[&.writeTemplateLabel]:pr-2.5 in-[[data-workspace]]:[&.writeTemplateLabel]:pb-1 in-[[data-workspace]]:[&.writeTemplateLabel]:pl-2.5 in-[[data-workspace]]:[&.writeTemplateLabel]:rounded-[999px] in-[[data-workspace]]:[&.writeTemplateLabel]:[background:#f1ecfe] in-[[data-workspace]]:[&.writeTemplateLabel]:text-[#6e44e0] in-[[data-workspace]]:[&.writeTemplateLabel]:text-[11px] in-[[data-workspace]]:[&.writeTemplateLabel]:font-semibold in-[[data-workspace]]:[&.writeTemplateLabel]:leading-[1.3]',
        className,
      )}
    />
  );
}

export function EditorItemSearch({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writeItemSearch]:flex in-[[data-workspace]]:[&.writeItemSearch]:gap-2.5 in-[[data-workspace]]:[&.writeItemSearch]:items-center in-[[data-workspace]]:[&.writeItemSearch]:min-h-10.5 in-[[data-workspace]]:[&.writeItemSearch]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.writeItemSearch]:rounded-[12px] in-[[data-workspace]]:[&.writeItemSearch]:pt-0 in-[[data-workspace]]:[&.writeItemSearch]:pr-[13px] in-[[data-workspace]]:[&.writeItemSearch]:pb-0 in-[[data-workspace]]:[&.writeItemSearch]:pl-[13px] in-[[data-workspace]]:[&.writeItemSearch]:text-muted-foreground',
        'in-[[data-workspace]]:[&.writeItemSearch_input]:[flex:1] in-[[data-workspace]]:[&.writeItemSearch_input]:w-full in-[[data-workspace]]:[&.writeItemSearch_input]:min-w-0 in-[[data-workspace]]:[&.writeItemSearch_input]:min-h-10 in-[[data-workspace]]:[&.writeItemSearch_input]:pt-0 in-[[data-workspace]]:[&.writeItemSearch_input]:pr-0 in-[[data-workspace]]:[&.writeItemSearch_input]:pb-0 in-[[data-workspace]]:[&.writeItemSearch_input]:pl-0 in-[[data-workspace]]:[&.writeItemSearch_input]:[border:0] in-[[data-workspace]]:[&.writeItemSearch_input]:rounded-0 in-[[data-workspace]]:[&.writeItemSearch_input]:bg-transparent in-[[data-workspace]]:[&.writeItemSearch_input]:text-[12px]',
        className,
      )}
    />
  );
}

export function EditorPanelHint({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writePanelHint]:text-[12px] in-[[data-workspace]]:[&.writePanelHint]:leading-[1.6] in-[[data-workspace]]:[&.writePanelHint]:text-muted-foreground in-[[data-workspace]]:[&.writePanelHint]:mt-3.5 in-[[data-workspace]]:[&.writePanelHint]:mr-0 in-[[data-workspace]]:[&.writePanelHint]:mb-3.5 in-[[data-workspace]]:[&.writePanelHint]:ml-0',
        className,
      )}
    />
  );
}

export function EditorHoverPreview({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[&.writeHoverPreview]:fixed! [&.writeHoverPreview]:right-auto! [&.writeHoverPreview]:bottom-auto! [&.writeHoverPreview]:w-78! [&.writeHoverPreview]:max-h-81 [&.writeHoverPreview]:overflow-hidden [&.writeHoverPreview]:pointer-events-none [&.writeHoverPreview]:z-[70] [&.writeHoverPreview]:bg-white [&.writeHoverPreview]:[border:1px_solid_#e8e8ee] [&.writeHoverPreview]:rounded-[16px] [&.writeHoverPreview]:[box-shadow:0_12px_40px_#18181b25] [&.writeHoverPreview]:pt-3.5 [&.writeHoverPreview]:pr-3.5 [&.writeHoverPreview]:pb-3.5 [&.writeHoverPreview]:pl-3.5',
        '[&.writeHoverPreview_>_small]:block [&.writeHoverPreview_>_small]:text-[#777] [&.writeHoverPreview_>_small]:text-[11px] [&.writeHoverPreview_>_small]:mb-2.5',
        className,
      )}
    />
  );
}
