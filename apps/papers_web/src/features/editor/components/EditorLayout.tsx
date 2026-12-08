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
        'min-w-0 border-l border-border bg-background p-0! min-[1101px]:h-full min-[1101px]:min-h-0 min-[1101px]:overflow-hidden max-[901px]:border-l-0 max-[901px]:border-t',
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
        'flex h-full min-h-0 flex-col gap-3 p-5 [&>label]:shrink-0 [&>p]:shrink-0 [&>fieldset]:shrink-0 [&>section]:shrink-0 data-[tab=개요]:overflow-auto data-[tab="문서_정보"]:overflow-auto',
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
