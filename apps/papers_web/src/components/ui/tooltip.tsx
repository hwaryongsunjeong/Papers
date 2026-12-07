'use client';

import * as React from 'react';
import { Tooltip as Primitive } from 'radix-ui';
import { cn } from '@/lib/utils';

export function Tooltip({
  children,
  ...props
}: React.ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Provider delayDuration={0}>
      <Primitive.Root {...props}>{children}</Primitive.Root>
    </Primitive.Provider>
  );
}
export const TooltipTrigger = Primitive.Trigger;
export function TooltipContent({
  className,
  children,
  sideOffset = 16,
  ...props
}: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={sideOffset}
        className={cn(
          'z-[100] max-w-64 rounded-lg border border-[#454149] bg-[#2B282F] px-3 py-2 text-xs font-medium leading-relaxed text-[#F4F1F4] shadow-md',
          className,
        )}
        {...props}
      >
        {children}
        <Primitive.Arrow width={10} height={6} className="fill-[#2B282F]" />
      </Primitive.Content>
    </Primitive.Portal>
  );
}
