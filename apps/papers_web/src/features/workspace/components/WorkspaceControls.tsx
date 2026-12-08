import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function WorkspaceActions({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.actions]:flex in-[[data-workspace]]:[&.actions]:items-center in-[[data-workspace]]:[&.actions]:gap-[var(--pb-size-12)] in-[[data-workspace]]:[&.actions]:flex-wrap in-[[data-workspace]]:[&.actions]:mt-4 in-[[data-workspace]]:[&.actions]:mr-0 in-[[data-workspace]]:[&.actions]:mb-4 in-[[data-workspace]]:[&.actions]:ml-0 in-[[data-workspace]]:[&.actions]:justify-end',
        'print:in-[[data-workspace]]:[&.actions]:hidden!',
        '[[data-workspace]_.inviteForm_&.actions_button:last-child]:[flex:1]',
        className,
      )}
    />
  );
}

export function WorkspaceButton({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.button]:inline-flex in-[[data-workspace]]:[&.button]:items-center in-[[data-workspace]]:[&.button]:justify-center in-[[data-workspace]]:[&.button]:min-h-9.5 in-[[data-workspace]]:[&.button]:pt-[7px] in-[[data-workspace]]:[&.button]:pr-3.5 in-[[data-workspace]]:[&.button]:pb-[7px] in-[[data-workspace]]:[&.button]:pl-3.5 in-[[data-workspace]]:[&.button]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.button]:rounded-[10px] in-[[data-workspace]]:[&.button]:bg-white in-[[data-workspace]]:[&.button]:text-foreground in-[[data-workspace]]:[&.button]:[font:inherit] in-[[data-workspace]]:[&.button]:cursor-pointer in-[[data-workspace]]:[&.button]:no-underline',
        'in-[[data-workspace]]:[&.button:hover]:bg-muted',
        className,
      )}
    />
  );
}

export function WorkspacePrimary({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.primary]:bg-primary in-[[data-workspace]]:[&.primary]:text-white in-[[data-workspace]]:[&.primary]:border-primary',
        'in-[[data-workspace]]:[&.primary:hover]:bg-primary in-[[data-workspace]]:[&.primary:hover]:text-white in-[[data-workspace]]:[&.primary:hover]:border-primary',
        className,
      )}
    />
  );
}

export function WorkspaceField({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-workspace]_label&.field]:grid [[data-workspace]_label&.field]:gap-1.5 [[data-workspace]_label&.field]:mt-3.5 [[data-workspace]_label&.field]:mr-0 [[data-workspace]_label&.field]:mb-3.5 [[data-workspace]_label&.field]:ml-0 [[data-workspace]_label&.field]:font-semibold',
        '[[data-workspace]_.documentStage_&.field:has(input)]:text-0 [[data-workspace]_.documentStage_&.field:has(input)]:gap-0 [[data-workspace]_.documentStage_&.field:has(input)]:mt-3 [[data-workspace]_.documentStage_&.field:has(input)]:mr-0 [[data-workspace]_.documentStage_&.field:has(input)]:mb-3 [[data-workspace]_.documentStage_&.field:has(input)]:ml-0',
        "[[data-workspace][data-view='문서_열람']_.editorSplit_>_aside_&.field]:mt-auto",
        'min-[1101px]:[[data-workspace]_.profileLayout_&.field:has(input[readonly])]:[grid-column:1/-1]',
        "min-[1101px]:[[data-workspace][data-view='스페이스_설정']_&.field:has(textarea,_input[readonly])]:[grid-column:1/-1]",
        "[[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mt-3.5 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mr-0 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mb-5.5 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:ml-0",
        "[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-[length:var(--pb-font-32)] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:font-extrabold [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:leading-[1.3] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-foreground [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:[letter-spacing:-0.025em] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:[border:0] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:min-h-10 [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:rounded-0 [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:bg-transparent",
        "max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-[length:var(--pb-font-25)]",
        "[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input::placeholder]:text-[#cacace]",
        className,
      )}
    />
  );
}

export function WorkspaceMuted({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.muted]:text-muted-foreground',
        className,
      )}
    />
  );
}

export function WorkspaceChip({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.chip]:w-[fit-content] in-[[data-workspace]]:[&.chip]:bg-accent in-[[data-workspace]]:[&.chip]:text-primary in-[[data-workspace]]:[&.chip]:rounded-[999px] in-[[data-workspace]]:[&.chip]:text-[12px] in-[[data-workspace]]:[&.chip]:pt-[3px] in-[[data-workspace]]:[&.chip]:pr-2.5 in-[[data-workspace]]:[&.chip]:pb-[3px] in-[[data-workspace]]:[&.chip]:pl-2.5 in-[[data-workspace]]:[&.chip]:font-semibold',
        '[[data-workspace]_.profileCard_&.chip]:mt-2 [[data-workspace]_.profileCard_&.chip]:mr-auto [[data-workspace]_.profileCard_&.chip]:mb-2 [[data-workspace]_.profileCard_&.chip]:ml-auto',
        '[[data-workspace]_.miniTable_&.chip]:text-[11px]',
        className,
      )}
    />
  );
}

export function WorkspaceSplit({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.split]:grid in-[[data-workspace]]:[&.split]:[grid-template-columns:minmax(0,_1fr)_minmax(280px,_32%)] in-[[data-workspace]]:[&.split]:gap-5 in-[[data-workspace]]:[&.split]:[align-items:start]',
        'max-[1101px]:in-[[data-workspace]]:[&.split]:[grid-template-columns:repeat(1,minmax(0,1fr))]',
        className,
      )}
    />
  );
}

export function WorkspaceStack({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.stack]:grid in-[[data-workspace]]:[&.stack]:gap-3',
        className,
      )}
    />
  );
}
