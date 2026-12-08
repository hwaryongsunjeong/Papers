import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function WorkspaceProfileLayout({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.profileLayout]:grid in-[[data-workspace]]:[&.profileLayout]:[grid-template-columns:minmax(180px,_24%)_minmax(0,_1fr)] in-[[data-workspace]]:[&.profileLayout]:gap-6',
        'max-[681px]:in-[[data-workspace]]:[&.profileLayout]:[grid-template-columns:1fr]',
        'min-[1200px]:in-[[data-workspace]]:[&.profileLayout]:[grid-template-columns:340px_minmax(0,_1fr)]',
        "in-[[data-workspace]]:[&_form_>_button[type='submit']]:flex in-[[data-workspace]]:[&_form_>_button[type='submit']]:ml-auto",
        className,
      )}
    />
  );
}

export function WorkspaceProfileCard({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.profileCard]:bg-muted in-[[data-workspace]]:[&.profileCard]:rounded-[16px] in-[[data-workspace]]:[&.profileCard]:pt-6 in-[[data-workspace]]:[&.profileCard]:pr-6 in-[[data-workspace]]:[&.profileCard]:pb-6 in-[[data-workspace]]:[&.profileCard]:pl-6 in-[[data-workspace]]:[&.profileCard]:text-center in-[[data-workspace]]:[&.profileCard]:self-start',
        'in-[[data-workspace]]:[&.profileCard_hr]:[border:0] in-[[data-workspace]]:[&.profileCard_hr]:[border-top:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.profileCard_hr]:mt-6 in-[[data-workspace]]:[&.profileCard_hr]:mr-0 in-[[data-workspace]]:[&.profileCard_hr]:mb-6 in-[[data-workspace]]:[&.profileCard_hr]:ml-0',
        "in-[[data-workspace]]:[&_>_[data-slot='avatar']]:w-22 in-[[data-workspace]]:[&_>_[data-slot='avatar']]:h-22",
        "in-[[data-workspace]]:[&.profileCard_>_[data-slot='avatar']_>_span]:text-[28px]",
        "min-[1101px]:[[data-workspace][data-view='마이페이지']_&.profileCard]:text-left",
        "min-[1101px]:[[data-workspace][data-view='마이페이지']_&.profileCard_>_:is(h2,_small,_.chip)]:block min-[1101px]:[[data-workspace][data-view='마이페이지']_&.profileCard_>_:is(h2,_small,_.chip)]:text-center",
        "min-[1101px]:[[data-workspace][data-view='마이페이지']_&_>_[data-slot='avatar']]:flex min-[1101px]:[[data-workspace][data-view='마이페이지']_&_>_[data-slot='avatar']]:mt-0 min-[1101px]:[[data-workspace][data-view='마이페이지']_&_>_[data-slot='avatar']]:mr-auto min-[1101px]:[[data-workspace][data-view='마이페이지']_&_>_[data-slot='avatar']]:mb-0 min-[1101px]:[[data-workspace][data-view='마이페이지']_&_>_[data-slot='avatar']]:ml-auto",
        className,
      )}
    />
  );
}

export function WorkspacePerson({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.person]:flex in-[[data-workspace]]:[&.person]:items-center in-[[data-workspace]]:[&.person]:gap-3',
        'in-[[data-workspace]]:[&.person_small]:block',
        "[[data-workspace][data-view='구성원']_&.person]:flex [[data-workspace][data-view='구성원']_&.person]:items-center [[data-workspace][data-view='구성원']_&.person]:gap-3",
        "[[data-workspace][data-view='구성원']_&.person_small]:block",
        className,
      )}
    />
  );
}

export function WorkspaceProfileSpace({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.profileSpace]:bg-white in-[[data-workspace]]:[&.profileSpace]:pt-2.5 in-[[data-workspace]]:[&.profileSpace]:pr-3 in-[[data-workspace]]:[&.profileSpace]:pb-2.5 in-[[data-workspace]]:[&.profileSpace]:pl-3 in-[[data-workspace]]:[&.profileSpace]:rounded-[8px] in-[[data-workspace]]:[&.profileSpace]:text-left in-[[data-workspace]]:[&.profileSpace]:mt-2 in-[[data-workspace]]:[&.profileSpace]:mr-0 in-[[data-workspace]]:[&.profileSpace]:mb-2 in-[[data-workspace]]:[&.profileSpace]:ml-0',
        className,
      )}
    />
  );
}

export function WorkspaceRoleChoices({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.roleChoices]:[border:none] in-[[data-workspace]]:[&.roleChoices]:mt-4 in-[[data-workspace]]:[&.roleChoices]:mr-0 in-[[data-workspace]]:[&.roleChoices]:mb-4 in-[[data-workspace]]:[&.roleChoices]:ml-0 in-[[data-workspace]]:[&.roleChoices]:pt-0 in-[[data-workspace]]:[&.roleChoices]:pr-0 in-[[data-workspace]]:[&.roleChoices]:pb-0 in-[[data-workspace]]:[&.roleChoices]:pl-0',
        'in-[[data-workspace]]:[&.roleChoices_legend]:font-semibold in-[[data-workspace]]:[&.roleChoices_legend]:mb-2',
        'in-[[data-workspace]]:[&.roleChoices_label]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.roleChoices_label]:rounded-[8px] in-[[data-workspace]]:[&.roleChoices_label]:cursor-pointer in-[[data-workspace]]:[&.roleChoices_label]:inline-flex in-[[data-workspace]]:[&.roleChoices_label]:items-center in-[[data-workspace]]:[&.roleChoices_label]:justify-center in-[[data-workspace]]:[&.roleChoices_label]:gap-2 in-[[data-workspace]]:[&.roleChoices_label]:w-[50%] in-[[data-workspace]]:[&.roleChoices_label]:pt-3 in-[[data-workspace]]:[&.roleChoices_label]:pr-3 in-[[data-workspace]]:[&.roleChoices_label]:pb-3 in-[[data-workspace]]:[&.roleChoices_label]:pl-3',
        'in-[[data-workspace]]:[&.roleChoices_label:has(input:checked)]:bg-accent in-[[data-workspace]]:[&.roleChoices_label:has(input:checked)]:border-primary',
        className,
      )}
    />
  );
}

export function WorkspaceSpaceChoices({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.spaceChoices]:[border:none] in-[[data-workspace]]:[&.spaceChoices]:mt-4 in-[[data-workspace]]:[&.spaceChoices]:mr-0 in-[[data-workspace]]:[&.spaceChoices]:mb-4 in-[[data-workspace]]:[&.spaceChoices]:ml-0 in-[[data-workspace]]:[&.spaceChoices]:pt-0 in-[[data-workspace]]:[&.spaceChoices]:pr-0 in-[[data-workspace]]:[&.spaceChoices]:pb-0 in-[[data-workspace]]:[&.spaceChoices]:pl-0',
        'in-[[data-workspace]]:[&.spaceChoices_legend]:font-semibold in-[[data-workspace]]:[&.spaceChoices_legend]:mb-2',
        'in-[[data-workspace]]:[&.spaceChoices_label]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.spaceChoices_label]:rounded-[8px] in-[[data-workspace]]:[&.spaceChoices_label]:cursor-pointer in-[[data-workspace]]:[&.spaceChoices_label]:flex in-[[data-workspace]]:[&.spaceChoices_label]:items-center in-[[data-workspace]]:[&.spaceChoices_label]:gap-3 in-[[data-workspace]]:[&.spaceChoices_label]:pt-2.5 in-[[data-workspace]]:[&.spaceChoices_label]:pr-2.5 in-[[data-workspace]]:[&.spaceChoices_label]:pb-2.5 in-[[data-workspace]]:[&.spaceChoices_label]:pl-2.5',
        'in-[[data-workspace]]:[&.spaceChoices_label_input]:[order:2] in-[[data-workspace]]:[&.spaceChoices_label_input]:ml-auto',
        'in-[[data-workspace]]:[&.spaceChoices_label:has(input:checked)]:bg-accent in-[[data-workspace]]:[&.spaceChoices_label:has(input:checked)]:border-primary',
        className,
      )}
    />
  );
}

export function WorkspaceInviteForm({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:bg-muted in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:pt-2.5 in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:pr-2.5 in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:pb-2.5 in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:pl-2.5 in-[[data-workspace]]:[&.inviteForm_>_p:last-of-type]:rounded-[8px]',
        className,
      )}
    />
  );
}
