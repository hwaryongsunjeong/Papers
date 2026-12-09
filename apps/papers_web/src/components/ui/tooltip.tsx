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
          'origin-(--radix-tooltip-content-transform-origin) data-[state=delayed-open]:animate-in data-[state=instant-open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 fade-in-0 zoom-in-90 duration-200 ease-[cubic-bezier(0.22,1.4,0.36,1)] motion-reduce:animate-none z-[100] max-w-64 rounded-lg border-0 bg-[#2B282F] px-3 py-2 text-xs font-medium leading-relaxed text-[#F4F1F4] shadow-md',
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
