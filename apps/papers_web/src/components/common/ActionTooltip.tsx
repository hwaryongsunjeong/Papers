'use client';
import type { ReactElement } from 'react';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui';
export function ActionTooltip({
  label,
  children,
  disabled = false,
  side = 'left',
}: {
  label: string;
  children: ReactElement;
  disabled?: boolean;
  side?: 'left' | 'right';
}) {
  if (disabled) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} sideOffset={18}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

