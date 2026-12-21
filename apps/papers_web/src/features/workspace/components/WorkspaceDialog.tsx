import { X } from 'lucide-react';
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
  reportFooter,
  onEscapeKeyDown,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  wide?: boolean;
  fitToMain?: boolean;
  className?: string;
  children: ReactNode;
  reportFooter?: ReactNode;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={!reportFooter}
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
          reportFooter
            ? 'max-h-[92dvh] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-[920px]'
            : 'max-h-[90dvh] overflow-auto rounded-xl p-6 ' +
              (className ?? (wide ? 'sm:max-w-[850px]' : 'sm:max-w-[480px]'))
        }
      >
        {reportFooter ? (
          <header className="flex min-w-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:pl-7">
            <DialogTitle>{title}</DialogTitle>
            <button
              type="button"
              aria-label="미리보기 닫기"
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent p-0 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => onOpenChange(false)}
            >
              <X size={18} aria-hidden />
            </button>
          </header>
        ) : (
          <DialogTitle>{title}</DialogTitle>
        )}
        <Surface
          className={
            reportFooter
              ? 'min-h-0 overflow-y-auto overscroll-contain bg-muted/40 px-4 pb-5 break-keep sm:px-7'
              : fitToMain
                ? 'min-h-0 flex-1 overflow-auto'
                : undefined
          }
        >
          {children}
        </Surface>
        {reportFooter && (
          <Surface className="border-t border-border bg-background px-4 py-3 sm:px-7 [&>div]:mt-0! [&>div]:pt-0! [&>div]:gap-2! [&>div>div:last-child]:ml-auto">
            {reportFooter}
          </Surface>
        )}
      </DialogContent>
    </Dialog>
  );
}
