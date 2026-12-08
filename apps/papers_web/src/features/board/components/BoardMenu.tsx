import type { ComponentProps } from 'react';
import { DropdownMenuContent, DropdownMenuItem } from '@/components/ui';
import { cn } from '@/lib/utils';
export function BoardMenuContent({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      {...props}
      align="end"
      className={cn(
        'min-w-[172px] rounded-xl border border-solid border-[#e6e4ea] bg-white p-1.5 text-[#29272f] shadow-[0_8px_28px_#18181b1a]',
        className,
      )}
    />
  );
}
export function BoardMenuItem({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuItem>) {
  return (
    <DropdownMenuItem
      {...props}
      className={cn(
        'min-h-9 cursor-pointer rounded-[7px] px-2.5 py-2 text-[12px] leading-[var(--text-sm--line-height)] data-[highlighted]:bg-[#f5eff1] data-[highlighted]:text-[#7a1f2e]',
        className,
      )}
    />
  );
}
