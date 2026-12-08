import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function EditorPriority({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writePriority]:mt-0 in-[[data-view='문서_작성']]:[&.writePriority]:mr-0 in-[[data-view='문서_작성']]:[&.writePriority]:mb-3.5 in-[[data-view='문서_작성']]:[&.writePriority]:ml-0 in-[[data-view='문서_작성']]:[&.writePriority]:pt-0 in-[[data-view='문서_작성']]:[&.writePriority]:pr-0 in-[[data-view='문서_작성']]:[&.writePriority]:pb-0 in-[[data-view='문서_작성']]:[&.writePriority]:pl-0 in-[[data-view='문서_작성']]:[&.writePriority]:[border:0] in-[[data-view='문서_작성']]:[&.writePriority]:min-w-0 in-[[data-view='문서_작성']]:[&.writePriority]:flex in-[[data-view='문서_작성']]:[&.writePriority]:gap-2",
        "in-[[data-view='문서_작성']]:[&.writePriority_legend]:text-[12px] in-[[data-view='문서_작성']]:[&.writePriority_legend]:font-semibold in-[[data-view='문서_작성']]:[&.writePriority_legend]:text-muted-foreground in-[[data-view='문서_작성']]:[&.writePriority_legend]:mb-2 in-[[data-view='문서_작성']]:[&.writePriority_legend]:pt-0 in-[[data-view='문서_작성']]:[&.writePriority_legend]:pr-0 in-[[data-view='문서_작성']]:[&.writePriority_legend]:pb-0 in-[[data-view='문서_작성']]:[&.writePriority_legend]:pl-0",
        "in-[[data-view='문서_작성']]:[&.writePriority_label]:flex in-[[data-view='문서_작성']]:[&.writePriority_label]:[flex:1] in-[[data-view='문서_작성']]:[&.writePriority_label]:items-center in-[[data-view='문서_작성']]:[&.writePriority_label]:justify-center in-[[data-view='문서_작성']]:[&.writePriority_label]:gap-[7px] in-[[data-view='문서_작성']]:[&.writePriority_label]:text-[13px] in-[[data-view='문서_작성']]:[&.writePriority_label]:min-h-11 in-[[data-view='문서_작성']]:[&.writePriority_label]:[border:1px_solid_var(--pb-border)] in-[[data-view='문서_작성']]:[&.writePriority_label]:rounded-[12px] in-[[data-view='문서_작성']]:[&.writePriority_label]:cursor-pointer",
        "in-[[data-view='문서_작성']]:[&.writePriority_label:has(:checked)]:[background:#faf5f6] in-[[data-view='문서_작성']]:[&.writePriority_label:has(:checked)]:border-primary",
        "in-[[data-view='문서_작성']]:[&.writePriority_input]:absolute in-[[data-view='문서_작성']]:[&.writePriority_input]:w-[1px] in-[[data-view='문서_작성']]:[&.writePriority_input]:h-[1px] in-[[data-view='문서_작성']]:[&.writePriority_input]:[opacity:0]",
        "in-[[data-view='문서_작성']]:[&.writePriority_label:has(:focus-visible)]:[outline:2px_solid_var(--pb-text-primary)] in-[[data-view='문서_작성']]:[&.writePriority_label:has(:focus-visible)]:[outline-offset:2px]",
        className,
      )}
    />
  );
}

export function EditorPeopleField({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writePeopleField]:mt-5",
        "in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:text-[12px] in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:font-semibold in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:text-muted-foreground in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:mt-0 in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:mr-0 in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:mb-2 in-[[data-view='문서_작성']]:[&.writePeopleField_h3]:ml-0",
        className,
      )}
    />
  );
}

export function EditorPeopleChips({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writePeopleChips]:[border:1px_solid_var(--pb-border)] in-[[data-view='문서_작성']]:[&.writePeopleChips]:rounded-[12px] in-[[data-view='문서_작성']]:[&.writePeopleChips]:min-h-12 in-[[data-view='문서_작성']]:[&.writePeopleChips]:pt-2 in-[[data-view='문서_작성']]:[&.writePeopleChips]:pr-2.5 in-[[data-view='문서_작성']]:[&.writePeopleChips]:pb-2 in-[[data-view='문서_작성']]:[&.writePeopleChips]:pl-2.5 in-[[data-view='문서_작성']]:[&.writePeopleChips]:flex in-[[data-view='문서_작성']]:[&.writePeopleChips]:flex-wrap in-[[data-view='문서_작성']]:[&.writePeopleChips]:gap-1.5",
        className,
      )}
    />
  );
}

export function EditorPersonChip({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writePersonChip]:inline-flex in-[[data-view='문서_작성']]:[&.writePersonChip]:items-center in-[[data-view='문서_작성']]:[&.writePersonChip]:gap-1.5 in-[[data-view='문서_작성']]:[&.writePersonChip]:rounded-[999px] in-[[data-view='문서_작성']]:[&.writePersonChip]:bg-muted in-[[data-view='문서_작성']]:[&.writePersonChip]:pt-[3px] in-[[data-view='문서_작성']]:[&.writePersonChip]:pr-[7px] in-[[data-view='문서_작성']]:[&.writePersonChip]:pb-[3px] in-[[data-view='문서_작성']]:[&.writePersonChip]:pl-1 in-[[data-view='문서_작성']]:[&.writePersonChip]:text-[12px]",
        "in-[[data-view='문서_작성']]:[&_[data-slot='avatar']]:w-5.5 in-[[data-view='문서_작성']]:[&_[data-slot='avatar']]:h-5.5",
        "in-[[data-view='문서_작성']]:[&.writePersonChip_button]:grid in-[[data-view='문서_작성']]:[&.writePersonChip_button]:place-items-center in-[[data-view='문서_작성']]:[&.writePersonChip_button]:[border:0] in-[[data-view='문서_작성']]:[&.writePersonChip_button]:pt-0 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:pr-0 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:pb-0 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:pl-0 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:min-h-5 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:w-5 in-[[data-view='문서_작성']]:[&.writePersonChip_button]:bg-transparent in-[[data-view='문서_작성']]:[&.writePersonChip_button]:text-muted-foreground",
        className,
      )}
    />
  );
}

export function EditorAddPerson({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        "in-[[data-view='문서_작성']]:[&.writeAddPerson]:inline-flex in-[[data-view='문서_작성']]:[&.writeAddPerson]:items-center in-[[data-view='문서_작성']]:[&.writeAddPerson]:gap-0.5 in-[[data-view='문서_작성']]:[&.writeAddPerson]:[border:1px_dashed_#d4d4d8] in-[[data-view='문서_작성']]:[&.writeAddPerson]:rounded-[999px] in-[[data-view='문서_작성']]:[&.writeAddPerson]:bg-transparent in-[[data-view='문서_작성']]:[&.writeAddPerson]:pt-1 in-[[data-view='문서_작성']]:[&.writeAddPerson]:pr-2.5 in-[[data-view='문서_작성']]:[&.writeAddPerson]:pb-1 in-[[data-view='문서_작성']]:[&.writeAddPerson]:pl-2.5 in-[[data-view='문서_작성']]:[&.writeAddPerson]:text-[12px] in-[[data-view='문서_작성']]:[&.writeAddPerson]:font-normal in-[[data-view='문서_작성']]:[&.writeAddPerson]:min-h-7.5 in-[[data-view='문서_작성']]:[&.writeAddPerson]:text-[var(--pb-text-tertiary)]",
        className,
      )}
    />
  );
}

export function EditorPersonPicker({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writePersonPicker_>_p]:text-[13px] in-[[data-workspace]]:[&.writePersonPicker_>_p]:text-muted-foreground',
        className,
      )}
    />
  );
}

export function EditorPersonOptions({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writePersonOptions]:max-h-85 in-[[data-workspace]]:[&.writePersonOptions]:overflow-y-auto in-[[data-workspace]]:[&.writePersonOptions]:[margin-block:14px]',
        'in-[[data-workspace]]:[&.writePersonOptions_>_label]:flex in-[[data-workspace]]:[&.writePersonOptions_>_label]:gap-3 in-[[data-workspace]]:[&.writePersonOptions_>_label]:items-center in-[[data-workspace]]:[&.writePersonOptions_>_label]:pt-2.5 in-[[data-workspace]]:[&.writePersonOptions_>_label]:pr-2.5 in-[[data-workspace]]:[&.writePersonOptions_>_label]:pb-2.5 in-[[data-workspace]]:[&.writePersonOptions_>_label]:pl-2.5 in-[[data-workspace]]:[&.writePersonOptions_>_label]:rounded-[10px] in-[[data-workspace]]:[&.writePersonOptions_>_label]:cursor-pointer',
        'in-[[data-workspace]]:[&.writePersonOptions_>_label:has(:checked)]:[background:#faf5f6]',
        'in-[[data-workspace]]:[&.writePersonOptions_>_label:has(:focus-visible)]:[outline:2px_solid_var(--pb-text-primary)] in-[[data-workspace]]:[&.writePersonOptions_>_label:has(:focus-visible)]:[outline-offset:-2px]',
        'in-[[data-workspace]]:[&.writePersonOptions_input]:w-4 in-[[data-workspace]]:[&.writePersonOptions_input]:h-4 in-[[data-workspace]]:[&.writePersonOptions_input]:min-h-0 in-[[data-workspace]]:[&.writePersonOptions_input]:pt-0 in-[[data-workspace]]:[&.writePersonOptions_input]:pr-0 in-[[data-workspace]]:[&.writePersonOptions_input]:pb-0 in-[[data-workspace]]:[&.writePersonOptions_input]:pl-0 in-[[data-workspace]]:[&.writePersonOptions_input]:[accent-color:var(--pb-brand)]',
        'in-[[data-workspace]]:[&.writePersonOptions_strong]:block in-[[data-workspace]]:[&.writePersonOptions_strong]:text-[13px]',
        'in-[[data-workspace]]:[&.writePersonOptions_small]:block in-[[data-workspace]]:[&.writePersonOptions_small]:text-[11px] in-[[data-workspace]]:[&.writePersonOptions_small]:text-muted-foreground',
        'in-[[data-workspace]]:[&.writePersonOptions_svg]:ml-auto in-[[data-workspace]]:[&.writePersonOptions_svg]:text-primary',
        className,
      )}
    />
  );
}

export function EditorSelectAll({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.writeSelectAll]:block in-[[data-workspace]]:[&.writeSelectAll]:mt-3 in-[[data-workspace]]:[&.writeSelectAll]:mr-0 in-[[data-workspace]]:[&.writeSelectAll]:mb-0 in-[[data-workspace]]:[&.writeSelectAll]:ml-auto in-[[data-workspace]]:[&.writeSelectAll]:pt-1.5 in-[[data-workspace]]:[&.writeSelectAll]:pr-3 in-[[data-workspace]]:[&.writeSelectAll]:pb-1.5 in-[[data-workspace]]:[&.writeSelectAll]:pl-3 in-[[data-workspace]]:[&.writeSelectAll]:min-h-8 in-[[data-workspace]]:[&.writeSelectAll]:text-[12px]',
        className,
      )}
    />
  );
}
