'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { useContentBounds } from './useContentBounds';
import { Button } from './button';

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0',
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  showOverlay = true,
  motion,
  fitToMain = false,
  style,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean;
  showOverlay?: boolean;
  motion?: 'quick-pop';
  fitToMain?: boolean;
}) {
  const bounds = useContentBounds(fitToMain);
  return (
    <DialogPortal data-slot="dialog-portal">
      {showOverlay && <DialogOverlay />}
      <DialogPrimitive.Content
        data-slot="dialog-content"
        style={{ ...bounds, ...style }}
        className={cn(
          '@container/dialog fixed top-[50%] left-[50%] z-50 grid max-h-[90dvh] w-full overflow-y-auto max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-5 rounded-xl border-0 bg-background p-6 shadow-lg duration-200 outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 motion-safe:data-[state=open]:zoom-in-94! motion-safe:data-[state=open]:duration-350! motion-safe:data-[state=open]:ease-spring! sm:max-w-lg',
          '[&[data-slot=dialog-content]]:border-0 [&_[data-slot=dialog-title]]:m-0 [&_[data-slot=dialog-title]]:text-xl [&_[data-slot=dialog-title]]:leading-snug [&_[data-slot=dialog-description]]:mt-2 [&_[data-slot=dialog-description]]:mb-0 [&_[data-slot=dialog-description]]:text-xs [&_[data-slot=dialog-description]]:leading-relaxed',
          '[&_[data-slot=button]:not([data-size^=icon])]:h-9 [&_[data-slot=button]:not([data-size^=icon])]:min-h-9 [&_[data-slot=button]:not([data-size^=icon])]:rounded-lg [&_[data-slot=button]:not([data-size^=icon])]:px-3 [&_[data-slot=button]:not([data-size^=icon])]:py-0 [&_[data-slot=button]:not([data-size^=icon])]:text-xs',
          '[&_input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range])]:h-9 [&_input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range])]:min-h-9 [&_input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range])]:rounded-lg [&_input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=range])]:py-0 [&_input]:text-xs [&_[data-slot=form-select]]:h-9 [&_[data-slot=form-select]]:min-h-9 [&_[data-slot=form-select]]:py-0 [&_[data-slot=form-select]]:text-xs [&_label]:text-xs',
          motion === 'quick-pop' &&
            'motion-safe:data-[state=open]:duration-200! motion-safe:data-[state=open]:zoom-in-95! motion-safe:data-[state=open]:ease-[cubic-bezier(0.22,1.2,0.36,1)]! motion-reduce:animate-none',
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="[[data-slot=dialog-content]:has([data-dialog-dismiss=true])_&]:hidden absolute top-4 right-4 rounded-xs opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
          >
            <XIcon />
            <span className="sr-only">닫기</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('flex flex-col gap-2 text-left', className)}
      {...props}
    />
  );
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean;
  showOverlay?: boolean;
  motion?: 'quick-pop';
}) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">닫기</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  );
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('text-xl leading-snug font-semibold', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('text-xs leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
