import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

export function WorkspaceCard({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[.gallery_[data-gallery-card]&.card]:pt-0 [.gallery_[data-gallery-card]&.card]:pr-0 [.gallery_[data-gallery-card]&.card]:pb-0 [.gallery_[data-gallery-card]&.card]:pl-0 [.gallery_[data-gallery-card]&.card]:gap-0 [.gallery_[data-gallery-card]&.card]:overflow-hidden [.gallery_[data-gallery-card]&.card]:rounded-[18px]",
    "in-[[data-workspace]]:[&.card]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.card]:rounded-[14px] in-[[data-workspace]]:[&.card]:pt-5 in-[[data-workspace]]:[&.card]:pr-5 in-[[data-workspace]]:[&.card]:pb-5 in-[[data-workspace]]:[&.card]:pl-5 in-[[data-workspace]]:[&.card]:bg-white in-[[data-workspace]]:[&.card]:grid in-[[data-workspace]]:[&.card]:content-start in-[[data-workspace]]:[&.card]:text-left in-[[data-workspace]]:[&.card]:justify-stretch in-[[data-workspace]]:[&.card]:gap-2",
    "max-[601px]:in-[[data-workspace]]:[&.card]:pt-3.5 max-[601px]:in-[[data-workspace]]:[&.card]:pr-3.5 max-[601px]:in-[[data-workspace]]:[&.card]:pb-3.5 max-[601px]:in-[[data-workspace]]:[&.card]:pl-3.5",
    "in-[[data-workspace]]:[&.card_h3]:[margin:0]",
    "in-[[data-workspace]]:[&.card_p]:[margin:0]",
    className,
  )} />;
}

export function WorkspaceEditorActions({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.editorActions]:[margin:0] in-[[data-workspace]]:[&.editorActions]:pt-2.5 in-[[data-workspace]]:[&.editorActions]:pr-6 in-[[data-workspace]]:[&.editorActions]:pb-2.5 in-[[data-workspace]]:[&.editorActions]:pl-6 in-[[data-workspace]]:[&.editorActions]:min-h-16 in-[[data-workspace]]:[&.editorActions]:[border-bottom:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.editorActions]:mt-0 in-[[data-workspace]]:[&.editorActions]:mr-0 in-[[data-workspace]]:[&.editorActions]:mb-0 in-[[data-workspace]]:[&.editorActions]:ml-0",
    "max-[601px]:in-[[data-workspace]]:[&.editorActions]:pt-3 max-[601px]:in-[[data-workspace]]:[&.editorActions]:pr-3 max-[601px]:in-[[data-workspace]]:[&.editorActions]:pb-3 max-[601px]:in-[[data-workspace]]:[&.editorActions]:pl-3",
    "in-[[data-workspace]]:[&.editorActions_>_a:first-child]:mr-auto in-[[data-workspace]]:[&.editorActions_>_a:first-child]:no-underline",
    "in-[[data-view='문서_작성']]:[&.editorActions]:min-h-17 in-[[data-view='문서_작성']]:[&.editorActions]:pt-3 in-[[data-view='문서_작성']]:[&.editorActions]:pr-6 in-[[data-view='문서_작성']]:[&.editorActions]:pb-3 in-[[data-view='문서_작성']]:[&.editorActions]:pl-5 in-[[data-view='문서_작성']]:[&.editorActions]:gap-4 in-[[data-view='문서_작성']]:[&.editorActions]:flex-nowrap",
    "max-[601px]:in-[[data-view='문서_작성']]:[&.editorActions]:pr-3 max-[601px]:in-[[data-view='문서_작성']]:[&.editorActions]:pl-3 max-[601px]:in-[[data-view='문서_작성']]:[&.editorActions]:gap-2.5 max-[601px]:in-[[data-view='문서_작성']]:[&.editorActions]:flex-wrap max-[601px]:in-[[data-view='문서_작성']]:[&.editorActions]:justify-start",
    className,
  )} />;
}

export function WorkspaceEditorSplit({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.editorSplit]:[grid-template-columns:minmax(0,_1fr)_380px] in-[[data-workspace]]:[&.editorSplit]:gap-0! in-[[data-workspace]]:[&.editorSplit]:[align-items:stretch]",
    "max-[1101px]:in-[[data-workspace]]:[&.editorSplit]:[grid-template-columns:1fr]",
    "in-[[data-workspace]]:[&.editorSplit_>_aside]:bg-white in-[[data-workspace]]:[&.editorSplit_>_aside]:[border:0] in-[[data-workspace]]:[&.editorSplit_>_aside]:[border-left:1px_solid_var(--pb-border-subtle)] in-[[data-workspace]]:[&.editorSplit_>_aside]:rounded-0 in-[[data-workspace]]:[&.editorSplit_>_aside]:pt-5 in-[[data-workspace]]:[&.editorSplit_>_aside]:pr-5 in-[[data-workspace]]:[&.editorSplit_>_aside]:pb-5 in-[[data-workspace]]:[&.editorSplit_>_aside]:pl-5",
    "max-[1101px]:in-[[data-workspace]]:[&.editorSplit_>_aside]:[border-left:0] max-[1101px]:in-[[data-workspace]]:[&.editorSplit_>_aside]:[border-top:1px_solid_var(--pb-border)]",
    "in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:bg-transparent in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:max-w-full in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:mt-0 in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:mr-0 in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:mb-4 in-[[data-workspace]]:[&_aside_[data-slot='tabs-list']]:ml-0",
    "in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:[border-bottom:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:rounded-0 in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:w-full in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']]:justify-start",
    "in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:[flex:0_1_auto] in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:rounded-0 in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:bg-transparent in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:text-muted-foreground in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:shadow-none in-[[data-workspace]]:[&.editorSplit_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button]:[border:0]",
    "in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[aria-selected='true']]:text-primary in-[[data-workspace]]:[&_aside_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[aria-selected='true']]:[border-bottom:2px_solid_var(--pb-brand)]",
    "[[data-workspace][data-view='문서_열람']_&.editorSplit]:[grid-template-columns:minmax(0,_1fr)_400px]",
    "max-[1101px]:[[data-workspace][data-view='문서_열람']_&.editorSplit]:[grid-template-columns:1fr]",
    "[[data-workspace][data-view='문서_열람']_&.editorSplit_>_aside]:flex [[data-workspace][data-view='문서_열람']_&.editorSplit_>_aside]:flex-col",
    "[[data-workspace][data-view='문서_열람']_&.editorSplit_>_aside_>_button]:[align-self:flex-end]",
    "in-[[data-view='문서_작성']]:[&.editorSplit]:[grid-template-columns:minmax(0,_1fr)_380px]",
    "max-[1101px]:in-[[data-view='문서_작성']]:[&.editorSplit]:[grid-template-columns:minmax(0,_1fr)]",
    "min-[1101px]:in-[[data-view='문서_작성']]:[&.editorSplit]:[flex:1] min-[1101px]:in-[[data-view='문서_작성']]:[&.editorSplit]:h-full min-[1101px]:in-[[data-view='문서_작성']]:[&.editorSplit]:min-h-0 min-[1101px]:in-[[data-view='문서_작성']]:[&.editorSplit]:overflow-hidden",
    className,
  )} />;
}

export function WorkspaceLibraryHead({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.libraryHead]:flex in-[[data-workspace]]:[&.libraryHead]:justify-between in-[[data-workspace]]:[&.libraryHead]:items-center in-[[data-workspace]]:[&.libraryHead]:gap-3 in-[[data-workspace]]:[&.libraryHead]:flex-wrap in-[[data-workspace]]:[&.libraryHead]:mt-[-20px] in-[[data-workspace]]:[&.libraryHead]:mr-0 in-[[data-workspace]]:[&.libraryHead]:mb-3 in-[[data-workspace]]:[&.libraryHead]:ml-0",
    "in-[[data-workspace]]:[&.libraryHead_p]:text-muted-foreground",
    "in-[[data-workspace]]:[&.libraryHead_>_div]:flex in-[[data-workspace]]:[&.libraryHead_>_div]:gap-2 in-[[data-workspace]]:[&.libraryHead_>_div]:flex-wrap",
    className,
  )} />;
}

export function WorkspaceTabs({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[[data-workspace]_.toolbar_>_[data-slot='tabs']_&.tabs]:mt-0 [[data-workspace]_.toolbar_>_[data-slot='tabs']_&.tabs]:mr-0 [[data-workspace]_.toolbar_>_[data-slot='tabs']_&.tabs]:mb-0 [[data-workspace]_.toolbar_>_[data-slot='tabs']_&.tabs]:ml-0",
    "in-[[data-workspace]]:[&.tabs]:gap-[var(--pb-size-12)] in-[[data-workspace]]:[&.tabs]:flex in-[[data-workspace]]:[&.tabs]:items-center in-[[data-workspace]]:[&.tabs]:flex-wrap in-[[data-workspace]]:[&.tabs]:mt-4 in-[[data-workspace]]:[&.tabs]:mr-0 in-[[data-workspace]]:[&.tabs]:mb-4 in-[[data-workspace]]:[&.tabs]:ml-0",
    "print:in-[[data-workspace]]:[&.tabs]:hidden!",
    "in-[[data-workspace]]:[&.tabs_button]:rounded-[999px]",
    "in-[[data-workspace]]:[&_button[aria-selected='true']]:bg-foreground in-[[data-workspace]]:[&_button[aria-selected='true']]:text-white",
    className,
  )} />;
}

export function WorkspaceScroll({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.scroll]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.scroll]:rounded-[16px] in-[[data-workspace]]:[&.scroll]:max-w-full in-[[data-workspace]]:[&.scroll]:overflow-auto",
    "in-[[data-workspace]]:[&.scroll_th]:bg-muted",
    "[[data-workspace]_.prose_&.scroll]:[border:0] [[data-workspace]_.prose_&.scroll]:rounded-[8px]",
    "[[data-workspace]_.reportFilters_+_&.scroll_a]:no-underline",
    "[[data-workspace]_.reportFilters_+_&.scroll_a:hover]:underline",
    "[[data-workspace]_.reportFilters_+_&.scroll_td]:h-14.5",
    className,
  )} />;
}

export function WorkspaceProse({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.prose]:whitespace-normal",
    "in-[[data-workspace]]:[&.prose_p]:whitespace-pre-line in-[[data-workspace]]:[&.prose_p]:leading-[1.8]",
    "in-[[data-workspace]]:[&.prose_section]:mt-5 in-[[data-workspace]]:[&.prose_section]:mr-0 in-[[data-workspace]]:[&.prose_section]:mb-5 in-[[data-workspace]]:[&.prose_section]:ml-0",
    "in-[[data-workspace]]:[&.prose_table]:text-[13px]",
    "in-[[data-workspace]]:[&.prose_th]:pt-2.5 in-[[data-workspace]]:[&.prose_th]:pr-3.5 in-[[data-workspace]]:[&.prose_th]:pb-2.5 in-[[data-workspace]]:[&.prose_th]:pl-3.5",
    "in-[[data-workspace]]:[&.prose_td]:pt-2.5 in-[[data-workspace]]:[&.prose_td]:pr-3.5 in-[[data-workspace]]:[&.prose_td]:pb-2.5 in-[[data-workspace]]:[&.prose_td]:pl-3.5",
    className,
  )} />;
}

export function WorkspacePanel({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[[data-workspace]_.editorSplit_>_&.panel]:[border:0]",
    "[[data-workspace][data-view='통합_검색']_&.panel]:max-w-260 [[data-workspace][data-view='통합_검색']_&.panel]:[border:0] [[data-workspace][data-view='통합_검색']_&.panel]:pt-0 [[data-workspace][data-view='통합_검색']_&.panel]:pr-0 [[data-workspace][data-view='통합_검색']_&.panel]:pb-0 [[data-workspace][data-view='통합_검색']_&.panel]:pl-0",
    "in-[[data-workspace]]:[&.panel]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.panel]:rounded-[14px] in-[[data-workspace]]:[&.panel]:pt-5 in-[[data-workspace]]:[&.panel]:pr-5 in-[[data-workspace]]:[&.panel]:pb-5 in-[[data-workspace]]:[&.panel]:pl-5 in-[[data-workspace]]:[&.panel]:bg-white",
    "max-[601px]:in-[[data-workspace]]:[&.panel]:pt-3.5 max-[601px]:in-[[data-workspace]]:[&.panel]:pr-3.5 max-[601px]:in-[[data-workspace]]:[&.panel]:pb-3.5 max-[601px]:in-[[data-workspace]]:[&.panel]:pl-3.5",
    "[[data-workspace]_.editorSplit_&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[aria-selected='true']]:bg-transparent! [[data-workspace]_.editorSplit_&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[aria-selected='true']]:text-primary! [[data-workspace]_.editorSplit_&_>_[data-slot='tabs']_>_[data-slot='tabs-list']_>_button[aria-selected='true']]:rounded-0",
    className,
  )} />;
}

export function WorkspaceDocumentStage({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.documentStage]:bg-muted in-[[data-workspace]]:[&.documentStage]:[padding:28px_clamp(12px,_4vw,_80px)] in-[[data-workspace]]:[&.documentStage]:min-h-[calc(100dvh_-_104px)] in-[[data-workspace]]:[&.documentStage]:pt-8 in-[[data-workspace]]:[&.documentStage]:pr-6 in-[[data-workspace]]:[&.documentStage]:pb-8 in-[[data-workspace]]:[&.documentStage]:pl-6",
    "max-[1101px]:in-[[data-workspace]]:[&.documentStage]:min-h-0 max-[1101px]:in-[[data-workspace]]:[&.documentStage]:pt-4 max-[1101px]:in-[[data-workspace]]:[&.documentStage]:pr-4 max-[1101px]:in-[[data-workspace]]:[&.documentStage]:pb-4 max-[1101px]:in-[[data-workspace]]:[&.documentStage]:pl-4",
    "in-[[data-workspace]]:[&.documentStage_input]:[border:0]! in-[[data-workspace]]:[&.documentStage_input]:text-[28px]! in-[[data-workspace]]:[&.documentStage_input]:font-[750]",
    "in-[[data-workspace]]:[&.documentStage_textarea:not([data-document-comments]_textarea)]:[border:0]!",
    "in-[[data-workspace]]:[&.documentStage_textarea]:leading-[1.9]",
    "in-[[data-workspace]]:[&.documentStage_h3]:mt-5 in-[[data-workspace]]:[&.documentStage_h3]:mr-0 in-[[data-workspace]]:[&.documentStage_h3]:mb-2 in-[[data-workspace]]:[&.documentStage_h3]:ml-0",
    "in-[[data-workspace]]:[&.documentStage_input:not([type])]:w-full in-[[data-workspace]]:[&.documentStage_input:not([type])]:pt-0 in-[[data-workspace]]:[&.documentStage_input:not([type])]:pr-0 in-[[data-workspace]]:[&.documentStage_input:not([type])]:pb-0 in-[[data-workspace]]:[&.documentStage_input:not([type])]:pl-0",
    "min-[1200px]:in-[[data-workspace]]:[&.documentStage:has(.paper_input)_article.paper]:min-h-80",
    "in-[[data-view='문서_작성']]:[&.documentStage]:pt-0",
    "max-[601px]:in-[[data-view='문서_작성']]:[&.documentStage]:pr-3 max-[601px]:in-[[data-view='문서_작성']]:[&.documentStage]:pb-4 max-[601px]:in-[[data-view='문서_작성']]:[&.documentStage]:pl-3",
    "min-[1101px]:in-[[data-view='문서_작성']]:[&.documentStage]:h-full min-[1101px]:in-[[data-view='문서_작성']]:[&.documentStage]:min-h-0 min-[1101px]:in-[[data-view='문서_작성']]:[&.documentStage]:overflow-auto",
    className,
  )} />;
}

export function WorkspacePaper({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[[data-workspace]_.documentStage_article&.paper]:[padding:clamp(18px,_3vw,_54px)] [[data-workspace]_.documentStage_article&.paper]:[box-shadow:0_8px_28px_#18181b0a] [[data-workspace]_.documentStage_article&.paper]:min-h-0 [[data-workspace]_.documentStage_article&.paper]:w-[min(820px,_100%)] [[data-workspace]_.documentStage_article&.paper]:mt-0 [[data-workspace]_.documentStage_article&.paper]:mr-auto [[data-workspace]_.documentStage_article&.paper]:mb-0 [[data-workspace]_.documentStage_article&.paper]:ml-auto [[data-workspace]_.documentStage_article&.paper]:bg-white [[data-workspace]_.documentStage_article&.paper]:pt-10 [[data-workspace]_.documentStage_article&.paper]:pr-13 [[data-workspace]_.documentStage_article&.paper]:pb-10 [[data-workspace]_.documentStage_article&.paper]:pl-13 [[data-workspace]_.documentStage_article&.paper]:whitespace-normal [[data-workspace]_.documentStage_article&.paper]:[overflow-wrap:anywhere]",
    "max-[1101px]:[[data-workspace]_.documentStage_article&.paper]:pt-5 max-[1101px]:[[data-workspace]_.documentStage_article&.paper]:pr-5 max-[1101px]:[[data-workspace]_.documentStage_article&.paper]:pb-5 max-[1101px]:[[data-workspace]_.documentStage_article&.paper]:pl-5",
    "[[data-workspace]_article&.paper]:[border:1px_solid_var(--pb-border)] [[data-workspace]_article&.paper]:rounded-[14px] [[data-workspace]_article&.paper]:pt-5 [[data-workspace]_article&.paper]:pr-5 [[data-workspace]_article&.paper]:pb-5 [[data-workspace]_article&.paper]:pl-5 [[data-workspace]_article&.paper]:bg-white",
    "max-[601px]:[[data-workspace]_article&.paper]:pt-3.5 max-[601px]:[[data-workspace]_article&.paper]:pr-3.5 max-[601px]:[[data-workspace]_article&.paper]:pb-3.5 max-[601px]:[[data-workspace]_article&.paper]:pl-3.5",
    "in-[[data-workspace]]:[&.paper]:min-h-85 in-[[data-workspace]]:[&.paper]:whitespace-pre-wrap",
    "[[data-workspace]_.documentStage_article&.paper_h2]:text-[28px] [[data-workspace]_.documentStage_article&.paper_h2]:mt-3.5 [[data-workspace]_.documentStage_article&.paper_h2]:mr-0 [[data-workspace]_.documentStage_article&.paper_h2]:mb-6 [[data-workspace]_.documentStage_article&.paper_h2]:ml-0",
    "[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pt-10 [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pr-14 [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pb-14 [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pl-14 [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:[border:0] [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:rounded-[22px] [[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:[box-shadow:0_1px_2px_#18181b06,_0_10px_20px_#18181b06]",
    "max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pt-6 max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pr-5 max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pb-8 max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pl-5 max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:rounded-[16px]",
    "min-[601px]:max-[1101px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pt-7 min-[601px]:max-[1101px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pr-7 min-[601px]:max-[1101px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pb-7 min-[601px]:max-[1101px]:[[data-workspace][data-view='문서_작성']_.documentStage_article&.paper]:pl-7",
    className,
  )} />;
}

export function WorkspaceToolbar({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[[data-workspace][data-view='통합_검색']_&.toolbar]:max-w-270",
    "[[data-workspace]_[data-view='알림']_&.toolbar]:max-w-270",
    "[[data-workspace][data-view='통합_검색']_&.toolbar_input]:[flex:1] [[data-workspace][data-view='통합_검색']_&.toolbar_input]:h-13 [[data-workspace][data-view='통합_검색']_&.toolbar_input]:[border:1px_solid_var(--pb-text-primary)]",
    "in-[[data-workspace]]:[&.toolbar]:flex in-[[data-workspace]]:[&.toolbar]:items-center in-[[data-workspace]]:[&.toolbar]:gap-[var(--pb-size-12)] in-[[data-workspace]]:[&.toolbar]:flex-wrap in-[[data-workspace]]:[&.toolbar]:mt-4 in-[[data-workspace]]:[&.toolbar]:mr-0 in-[[data-workspace]]:[&.toolbar]:mb-4 in-[[data-workspace]]:[&.toolbar]:ml-0",
    "min-[1200px]:[[data-workspace][data-view='구성원']_>_&.toolbar]:justify-end min-[1200px]:[[data-workspace][data-view='구성원']_>_&.toolbar]:mt-[-55px] min-[1200px]:[[data-workspace][data-view='구성원']_>_&.toolbar]:mr-0 min-[1200px]:[[data-workspace][data-view='구성원']_>_&.toolbar]:mb-2 min-[1200px]:[[data-workspace][data-view='구성원']_>_&.toolbar]:ml-0",
    "min-[1101px]:[[data-workspace][data-view='알림']_&.toolbar]:max-w-full min-[1101px]:[[data-workspace][data-view='알림']_&.toolbar]:justify-between",
    className,
  )} />;
}

export function WorkspaceActions({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.actions]:flex in-[[data-workspace]]:[&.actions]:items-center in-[[data-workspace]]:[&.actions]:gap-[var(--pb-size-12)] in-[[data-workspace]]:[&.actions]:flex-wrap in-[[data-workspace]]:[&.actions]:mt-4 in-[[data-workspace]]:[&.actions]:mr-0 in-[[data-workspace]]:[&.actions]:mb-4 in-[[data-workspace]]:[&.actions]:ml-0 in-[[data-workspace]]:[&.actions]:justify-end",
    "print:in-[[data-workspace]]:[&.actions]:hidden!",
    "[[data-workspace]_.inviteForm_&.actions_button:last-child]:[flex:1]",
    className,
  )} />;
}

export function WorkspaceButton({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.button]:inline-flex in-[[data-workspace]]:[&.button]:items-center in-[[data-workspace]]:[&.button]:justify-center in-[[data-workspace]]:[&.button]:min-h-9.5 in-[[data-workspace]]:[&.button]:pt-[7px] in-[[data-workspace]]:[&.button]:pr-3.5 in-[[data-workspace]]:[&.button]:pb-[7px] in-[[data-workspace]]:[&.button]:pl-3.5 in-[[data-workspace]]:[&.button]:[border:1px_solid_var(--pb-border)] in-[[data-workspace]]:[&.button]:rounded-[10px] in-[[data-workspace]]:[&.button]:bg-white in-[[data-workspace]]:[&.button]:text-foreground in-[[data-workspace]]:[&.button]:[font:inherit] in-[[data-workspace]]:[&.button]:cursor-pointer in-[[data-workspace]]:[&.button]:no-underline",
    "in-[[data-workspace]]:[&.button:hover]:bg-muted",
    className,
  )} />;
}

export function WorkspacePrimary({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.primary]:bg-primary in-[[data-workspace]]:[&.primary]:text-white in-[[data-workspace]]:[&.primary]:border-primary",
    "in-[[data-workspace]]:[&.primary:hover]:bg-primary in-[[data-workspace]]:[&.primary:hover]:text-white in-[[data-workspace]]:[&.primary:hover]:border-primary",
    className,
  )} />;
}

export function WorkspaceField({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "[[data-workspace]_label&.field]:grid [[data-workspace]_label&.field]:gap-1.5 [[data-workspace]_label&.field]:mt-3.5 [[data-workspace]_label&.field]:mr-0 [[data-workspace]_label&.field]:mb-3.5 [[data-workspace]_label&.field]:ml-0 [[data-workspace]_label&.field]:font-semibold",
    "[[data-workspace]_.documentStage_&.field:has(input)]:text-0 [[data-workspace]_.documentStage_&.field:has(input)]:gap-0 [[data-workspace]_.documentStage_&.field:has(input)]:mt-3 [[data-workspace]_.documentStage_&.field:has(input)]:mr-0 [[data-workspace]_.documentStage_&.field:has(input)]:mb-3 [[data-workspace]_.documentStage_&.field:has(input)]:ml-0",
    "[[data-workspace][data-view='문서_열람']_.editorSplit_>_aside_&.field]:mt-auto",
    "min-[1101px]:[[data-workspace]_.profileLayout_&.field:has(input[readonly])]:[grid-column:1/-1]",
    "min-[1101px]:[[data-workspace][data-view='스페이스_설정']_&.field:has(textarea,_input[readonly])]:[grid-column:1/-1]",
    "[[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mt-3.5 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mr-0 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:mb-5.5 [[data-workspace][data-view='문서_작성']_.documentStage_&.field:has(input)]:ml-0",
    "[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-[32px] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:font-extrabold [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:leading-[1.3] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-foreground [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:[letter-spacing:-0.025em] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:[border:0] [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:min-h-10 [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:rounded-0 [[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:bg-transparent",
    "max-[601px]:[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input]:text-[25px]",
    "[[data-workspace][data-view='문서_작성']_.documentStage_&.field_>_input::placeholder]:text-[#cacace]",
    className,
  )} />;
}

export function WorkspaceMuted({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.muted]:text-muted-foreground",
    className,
  )} />;
}

export function WorkspaceChip({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.chip]:w-[fit-content] in-[[data-workspace]]:[&.chip]:bg-accent in-[[data-workspace]]:[&.chip]:text-primary in-[[data-workspace]]:[&.chip]:rounded-[999px] in-[[data-workspace]]:[&.chip]:text-[12px] in-[[data-workspace]]:[&.chip]:pt-[3px] in-[[data-workspace]]:[&.chip]:pr-2.5 in-[[data-workspace]]:[&.chip]:pb-[3px] in-[[data-workspace]]:[&.chip]:pl-2.5 in-[[data-workspace]]:[&.chip]:font-semibold",
    "[[data-workspace]_.profileCard_&.chip]:mt-2 [[data-workspace]_.profileCard_&.chip]:mr-auto [[data-workspace]_.profileCard_&.chip]:mb-2 [[data-workspace]_.profileCard_&.chip]:ml-auto",
    "[[data-workspace]_.miniTable_&.chip]:text-[11px]",
    className,
  )} />;
}

export function WorkspaceSplit({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.split]:grid in-[[data-workspace]]:[&.split]:[grid-template-columns:minmax(0,_1fr)_minmax(280px,_32%)] in-[[data-workspace]]:[&.split]:gap-5 in-[[data-workspace]]:[&.split]:[align-items:start]",
    "max-[1101px]:in-[[data-workspace]]:[&.split]:[grid-template-columns:repeat(1,minmax(0,1fr))]",
    className,
  )} />;
}

export function WorkspaceStack({ className, ...props }: ComponentProps<typeof Slot.Root>) {
  return <Slot.Root {...props} className={cn(
    "in-[[data-workspace]]:[&.stack]:grid in-[[data-workspace]]:[&.stack]:gap-3",
    className,
  )} />;
}
