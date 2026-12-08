import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function EditorBack({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "[[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:grid [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:place-items-center [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:w-10 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:h-10 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:[flex:0_0_40px] [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:pt-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:pr-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:pb-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:pl-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:mt-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:mr-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:mb-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:ml-0 [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:[border:0] [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:rounded-[12px] [[data-workspace][data-view='문서_작성']_.editorActions_>_&.writeBack:first-child]:bg-muted",
        className,
      )}
    />
  );
}

export function EditorBreadcrumb({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeBreadcrumb]:flex in-[[data-view='문서_작성']]:[&.writeBreadcrumb]:gap-3 in-[[data-view='문서_작성']]:[&.writeBreadcrumb]:items-center in-[[data-view='문서_작성']]:[&.writeBreadcrumb]:whitespace-nowrap in-[[data-view='문서_작성']]:[&.writeBreadcrumb]:text-[13px]",
        "in-[[data-view='문서_작성']]:[&.writeBreadcrumb_>_span]:text-muted-foreground",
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
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeStatus]:text-[11px] in-[[data-view='문서_작성']]:[&.writeStatus]:font-semibold in-[[data-view='문서_작성']]:[&.writeStatus]:pt-1 in-[[data-view='문서_작성']]:[&.writeStatus]:pr-2.5 in-[[data-view='문서_작성']]:[&.writeStatus]:pb-1 in-[[data-view='문서_작성']]:[&.writeStatus]:pl-2.5 in-[[data-view='문서_작성']]:[&.writeStatus]:[background:#f2f2f4] in-[[data-view='문서_작성']]:[&.writeStatus]:text-[#52525b] in-[[data-view='문서_작성']]:[&.writeStatus]:rounded-[999px] in-[[data-view='문서_작성']]:[&.writeStatus]:whitespace-nowrap",
        className,
      )}
    />
  );
}

export function EditorHeaderActions({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeHeaderActions]:flex in-[[data-view='문서_작성']]:[&.writeHeaderActions]:gap-4 in-[[data-view='문서_작성']]:[&.writeHeaderActions]:items-center in-[[data-view='문서_작성']]:[&.writeHeaderActions]:ml-auto",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeHeaderActions]:gap-2.5 max-[601px]:in-[[data-view='문서_작성']]:[&.writeHeaderActions]:w-full max-[601px]:in-[[data-view='문서_작성']]:[&.writeHeaderActions]:justify-end",
        "in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:h-11 in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:pt-0 in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:pr-4.5 in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:pb-0 in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:pl-4.5 in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:text-[13px] in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:rounded-[12px] in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:shadow-none",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeHeaderActions_>_button]:[padding-inline:12px]",
        className,
      )}
    />
  );
}

export function EditorSaveStatus({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeSaveStatus]:flex in-[[data-view='문서_작성']]:[&.writeSaveStatus]:items-center in-[[data-view='문서_작성']]:[&.writeSaveStatus]:gap-1.5 in-[[data-view='문서_작성']]:[&.writeSaveStatus]:text-[12px] in-[[data-view='문서_작성']]:[&.writeSaveStatus]:text-muted-foreground in-[[data-view='문서_작성']]:[&.writeSaveStatus]:whitespace-nowrap",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeSaveStatus]:text-[11px] max-[601px]:in-[[data-view='문서_작성']]:[&.writeSaveStatus]:mr-auto",
        "in-[[data-view='문서_작성']]:[&.writeSaveStatus_svg]:text-[#24a875]",
        className,
      )}
    />
  );
}

export function EditorFormattingToolbar({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:flex in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:gap-0.5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:items-center in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:min-h-12 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:pt-1.5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:pr-2.5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:pb-1.5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:pl-2.5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:mb-5 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:[border:1px_solid_var(--pb-border-subtle)] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:rounded-[15px] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:[box-shadow:0_3px_7px_#18181b04] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:overflow-x-auto",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeFormattingToolbar]:max-w-full",
        "in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:grid in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:place-items-center in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:[flex:0_0_32px] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:w-8 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:min-h-8 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:h-8 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:pt-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:pr-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:pb-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:pl-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:bg-transparent in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:text-secondary-foreground in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:[border:0] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button]:rounded-[6px]",
        "in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_button:hover]:bg-muted",
        "in-[[data-view='문서_작성']]:[&_button[aria-pressed='true']]:bg-muted",
        "in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:w-15 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:[flex:0_0_60px] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:min-h-8 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:h-8 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:pt-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:pr-1 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:pb-0 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:pl-1 in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:text-[12px] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:[border:0] in-[[data-view='문서_작성']]:[&.writeFormattingToolbar_select]:bg-transparent",
        '[&.writeFormattingToolbar]:sticky [&.writeFormattingToolbar]:top-0 [&.writeFormattingToolbar]:z-[20] [&.writeFormattingToolbar]:bg-white',
        className,
      )}
    />
  );
}

export function EditorToolbarDivider({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:w-[1px] in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:h-4.5 in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:bg-border in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:mt-0 in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:mr-1.5 in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:mb-0 in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:ml-1.5 in-[[data-view='문서_작성']]:[&.writeToolbarDivider]:[flex-shrink:0]",
        className,
      )}
    />
  );
}

export function EditorSidebarFrame({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeSidebar]:relative in-[[data-view='문서_작성']]:[&.writeSidebar]:pt-0 in-[[data-view='문서_작성']]:[&.writeSidebar]:pr-0 in-[[data-view='문서_작성']]:[&.writeSidebar]:pb-0 in-[[data-view='문서_작성']]:[&.writeSidebar]:pl-0 in-[[data-view='문서_작성']]:[&.writeSidebar]:min-w-0",
        "max-[1101px]:in-[[data-view='문서_작성']]:[&.writeSidebar]:[border-left:0]",
        "in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']]:gap-0",
        "in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:bg-transparent in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:w-full in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:rounded-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:h-[53px] in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:mt-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:mr-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:mb-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:ml-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:pt-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:pr-5 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:pb-0 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:pl-5 in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:[border-bottom:1px_solid_var(--pb-border-subtle)] in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:justify-start in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:gap-1",
        "in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:h-[53px] in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:pt-0 in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:pr-3.5 in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:pb-0 in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:pl-3.5 in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:text-[13px] in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:min-w-0 in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:[flex:0_0_auto]",
        "in-[[data-view='문서_작성']]:[&.writeSidebar_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button::after]:hidden",
        "in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[data-state='active']]:bg-transparent! in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[data-state='active']]:[border-bottom:2px_solid_var(--pb-brand)] in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[data-state='active']]:text-primary! in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[data-state='active']]:shadow-none in-[[data-view='문서_작성']]:[&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[data-state='active']]:rounded-0",
        'min-[1101px]:h-full min-[1101px]:min-h-0 min-[1101px]:overflow-hidden',
        "min-[1101px]:[&_>_[data-slot='tabs']]:h-full min-[1101px]:[&_>_[data-slot='tabs']]:flex min-[1101px]:[&_>_[data-slot='tabs']]:flex-col",
        "min-[1101px]:[&_[data-slot='tabs-content']]:min-h-0 min-[1101px]:[&_[data-slot='tabs-content']]:[flex:1] min-[1101px]:[&_[data-slot='tabs-content']]:overflow-hidden",
        "[&_[data-slot='tabs-content'][hidden]]:hidden!",
        "[&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:rounded-0 [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:[border:0] [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:[border-bottom:2px_solid_transparent] [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:bg-transparent [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:shadow-none [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:[transition:color_120ms_ease] [&_[data-slot='tabs-list']_[data-slot='tabs-trigger']]:text-muted-foreground",
        "[&_[data-slot='tabs-list']_[data-slot='tabs-trigger'][data-state='active']]:[border-bottom-color:var(--pb-brand)] [&_[data-slot='tabs-list']_[data-slot='tabs-trigger'][data-state='active']]:bg-transparent [&_[data-slot='tabs-list']_[data-slot='tabs-trigger'][data-state='active']]:text-primary [&_[data-slot='tabs-list']_[data-slot='tabs-trigger'][data-state='active']]:shadow-none",
        "[&.writeSidebar_[data-slot='tabs-trigger']::after]:hidden",
        className,
      )}
    />
  );
}

export function EditorSidebarContent({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pt-5 in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pr-6 in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pb-5 in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pl-6",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pr-5 max-[601px]:in-[[data-view='문서_작성']]:[&.writeSidebarContent]:pl-5",
        'min-[1101px]:h-full min-[1101px]:flex min-[1101px]:flex-col min-[1101px]:min-h-0',
        "min-[1101px]:[&[data-tab='문서_정보']]:overflow-auto",
        'min-[1101px]:[&.writeSidebarContent_>_:not(.writeTemplateGroups):not(.writeBlockChoices)]:[flex-shrink:0]',
        className,
      )}
    />
  );
}

export function EditorSaveError({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeSaveError]:pt-3 in-[[data-view='문서_작성']]:[&.writeSaveError]:pr-6 in-[[data-view='문서_작성']]:[&.writeSaveError]:pb-3 in-[[data-view='문서_작성']]:[&.writeSaveError]:pl-6 in-[[data-view='문서_작성']]:[&.writeSaveError]:flex in-[[data-view='문서_작성']]:[&.writeSaveError]:items-center in-[[data-view='문서_작성']]:[&.writeSaveError]:justify-between in-[[data-view='문서_작성']]:[&.writeSaveError]:gap-4 in-[[data-view='문서_작성']]:[&.writeSaveError]:text-[#b45317] in-[[data-view='문서_작성']]:[&.writeSaveError]:[background:#fdf1ea] in-[[data-view='문서_작성']]:[&.writeSaveError]:text-[13px]",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.writeSaveError]:flex-wrap",
        className,
      )}
    />
  );
}

export function EditorReplaceCopy({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writeReplaceCopy]:text-[13px] in-[[data-workspace]]:[&.writeReplaceCopy]:text-[var(--pb-text-tertiary)] in-[[data-workspace]]:[&.writeReplaceCopy]:leading-[1.9]',
        'in-[[data-workspace]]:[&.writeReplaceCopy_p]:mt-4 in-[[data-workspace]]:[&.writeReplaceCopy_p]:mr-0 in-[[data-workspace]]:[&.writeReplaceCopy_p]:mb-0 in-[[data-workspace]]:[&.writeReplaceCopy_p]:ml-0',
        'in-[[data-workspace]]:[&.writeReplaceCopy_a]:text-[inherit]',
        'in-[[data-workspace]]:[&.writeReplaceCopy_a:hover]:underline',
        className,
      )}
    />
  );
}

export function EditorToast({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writeToast]:fixed in-[[data-workspace]]:[&.writeToast]:left-[50%] in-[[data-workspace]]:[&.writeToast]:bottom-7 in-[[data-workspace]]:[&.writeToast]:[transform:translateX(-50%)] in-[[data-workspace]]:[&.writeToast]:z-[70] in-[[data-workspace]]:[&.writeToast]:mt-0 in-[[data-workspace]]:[&.writeToast]:mr-0 in-[[data-workspace]]:[&.writeToast]:mb-0 in-[[data-workspace]]:[&.writeToast]:ml-0 in-[[data-workspace]]:[&.writeToast]:pt-3 in-[[data-workspace]]:[&.writeToast]:pr-5 in-[[data-workspace]]:[&.writeToast]:pb-3 in-[[data-workspace]]:[&.writeToast]:pl-5 in-[[data-workspace]]:[&.writeToast]:[background:#18181b] in-[[data-workspace]]:[&.writeToast]:text-white in-[[data-workspace]]:[&.writeToast]:rounded-[12px] in-[[data-workspace]]:[&.writeToast]:text-[13px] in-[[data-workspace]]:[&.writeToast]:[box-shadow:0_8px_24px_#18181b1f]',
        className,
      )}
    />
  );
}
