import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function WorkspaceViewSubtitle({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.viewSubtitle]:mt-[-16px] in-[[data-workspace]]:[&.viewSubtitle]:mr-0 in-[[data-workspace]]:[&.viewSubtitle]:mb-6 in-[[data-workspace]]:[&.viewSubtitle]:ml-0 in-[[data-workspace]]:[&.viewSubtitle]:text-muted-foreground',
        className,
      )}
    />
  );
}

export function WorkspaceTemplateBanner({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.templateBanner]:min-h-44 in-[[data-workspace]]:[&.templateBanner]:grid in-[[data-workspace]]:[&.templateBanner]:content-center in-[[data-workspace]]:[&.templateBanner]:justify-items-start in-[[data-workspace]]:[&.templateBanner]:gap-3',
        'in-[[data-workspace]]:[&.templateBanner_h2]:text-[22px]',
        className,
      )}
    />
  );
}

export function WorkspacePaperMeta({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        '[[data-workspace]_.documentStage_&.paperMeta]:text-[length:var(--pb-font-12)] [[data-workspace]_.documentStage_&.paperMeta]:text-muted-foreground',
        "in-[[data-view='문서_작성']]:[&.paperMeta]:flex in-[[data-view='문서_작성']]:[&.paperMeta]:items-center in-[[data-view='문서_작성']]:[&.paperMeta]:gap-2.5 in-[[data-view='문서_작성']]:[&.paperMeta]:text-[12px] in-[[data-view='문서_작성']]:[&.paperMeta]:text-[#a1a1aa]",
        "max-[601px]:in-[[data-view='문서_작성']]:[&.paperMeta]:gap-2 max-[601px]:in-[[data-view='문서_작성']]:[&.paperMeta]:text-[11px] max-[601px]:in-[[data-view='문서_작성']]:[&.paperMeta]:flex-wrap",
        "in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:[background:#f2f2f4] in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:text-muted-foreground in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:pt-1 in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:pr-2.5 in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:pb-1 in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:pl-2.5 in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:rounded-[999px] in-[[data-view='문서_작성']]:[&.paperMeta_>_span]:text-[11px]",
        className,
      )}
    />
  );
}

export function WorkspaceDocComment({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.docComment]:flex in-[[data-workspace]]:[&.docComment]:items-start in-[[data-workspace]]:[&.docComment]:gap-2.5 in-[[data-workspace]]:[&.docComment]:mt-6 in-[[data-workspace]]:[&.docComment]:mr-0 in-[[data-workspace]]:[&.docComment]:mb-6 in-[[data-workspace]]:[&.docComment]:ml-0',
        'in-[[data-workspace]]:[&.docComment_p]:mt-1.5 in-[[data-workspace]]:[&.docComment_p]:mr-0 in-[[data-workspace]]:[&.docComment_p]:mb-1.5 in-[[data-workspace]]:[&.docComment_p]:ml-0',
        className,
      )}
    />
  );
}

export function WorkspaceReasonChoices({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.reasonChoices]:flex in-[[data-workspace]]:[&.reasonChoices]:gap-1.5 in-[[data-workspace]]:[&.reasonChoices]:flex-wrap in-[[data-workspace]]:[&.reasonChoices]:mt-4 in-[[data-workspace]]:[&.reasonChoices]:mr-0 in-[[data-workspace]]:[&.reasonChoices]:mb-4 in-[[data-workspace]]:[&.reasonChoices]:ml-0',
        className,
      )}
    />
  );
}

export function WorkspaceSuccessMark({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'in-[[data-workspace]]:[&.successMark]:w-12 in-[[data-workspace]]:[&.successMark]:h-12 in-[[data-workspace]]:[&.successMark]:mt-0 in-[[data-workspace]]:[&.successMark]:mr-auto in-[[data-workspace]]:[&.successMark]:mb-0 in-[[data-workspace]]:[&.successMark]:ml-auto in-[[data-workspace]]:[&.successMark]:[background:var(--pb-approved-bg)] in-[[data-workspace]]:[&.successMark]:text-primary in-[[data-workspace]]:[&.successMark]:rounded-[50%] in-[[data-workspace]]:[&.successMark]:grid in-[[data-workspace]]:[&.successMark]:place-items-center',
        className,
      )}
    />
  );
}

export function WorkspacePapersEditor({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn('min-w-0', className)} />;
}

export function WorkspaceDocumentToolbar({
  className,
  ...props
}: ComponentProps<typeof Slot.Root>) {
  return (
    <Slot.Root
      {...props}
      className={cn(
        'sticky top-0 z-[25] [background:#f5f5f7] pt-0 pr-6 pb-3 pl-6',
        '[&:empty]:hidden',
        '[&_.writeFormattingToolbar]:mt-0 [&_.writeFormattingToolbar]:mr-0 [&_.writeFormattingToolbar]:mb-0 [&_.writeFormattingToolbar]:ml-0 [&_.writeFormattingToolbar]:max-w-[none] [&_.writeFormattingToolbar]:rounded-[10px]',
        className,
      )}
    />
  );
}
