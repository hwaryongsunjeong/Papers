import { Surface } from './styles';
import { useRef, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui';

export function WorkspaceDialog({
  open,
  onOpenChange,
  title,
  wide = false,
  fitToMain = false,
  className,
  children,
  onEscapeKeyDown,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  wide?: boolean;
  fitToMain?: boolean;
  className?: string;
  children: ReactNode;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        fitToMain={fitToMain}
        aria-describedby={undefined}
        onPointerDownOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={onEscapeKeyDown}
        onOpenAutoFocus={() => {
          const active = document.activeElement;
          opener.current =
            active instanceof HTMLElement &&
            active !== document.body &&
            active !== document.documentElement &&
            active.matches(
              'button, a[href], input, select, textarea, [tabindex], [contenteditable="true"]',
            )
              ? active
              : null;
        }}
        onCloseAutoFocus={(event) => {
          const active = document.activeElement;
          // Preserve focus already moved by another dialog or its caller.
          if (
            active instanceof HTMLElement &&
            active !== document.body &&
            active !== document.documentElement &&
            active.isConnected &&
            !(event.target instanceof Node && event.target.contains(active))
          ) {
            event.preventDefault();
            return;
          }
          const target = opener.current;
          if (
            target?.isConnected &&
            !target.matches(':disabled, [aria-disabled="true"]') &&
            !target.closest('[inert], [hidden], [aria-hidden="true"]') &&
            target.getClientRects().length > 0
          ) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
        className={
          'max-h-[90dvh] overflow-auto rounded-xl p-6 ' +
          (className ?? (wide ? 'sm:max-w-[850px]' : 'sm:max-w-[480px]'))
        }
      >
        <DialogTitle>{title}</DialogTitle>
        <Surface
          className={fitToMain ? 'min-h-0 flex-1 overflow-auto' : undefined}
        >
          {children}
        </Surface>
      </DialogContent>
    </Dialog>
  );
}
