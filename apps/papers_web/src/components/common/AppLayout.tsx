import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Shell({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      data-app-shell
      className={cn(
        "[background:var(--pb-bg-app)] grid [grid-template-columns:300px_minmax(0,_1fr)_52px] h-[100dvh] [transition:grid-template-columns_360ms_cubic-bezier(0.22,_1,_0.36,_1)] text-foreground max-[681px]:[grid-template-columns:repeat(1,minmax(0,1fr))] [&[data-compact='true']]:[grid-template-columns:84px_minmax(0,_1fr)_52px] max-[681px]:[&[data-compact='true']]:[grid-template-columns:repeat(1,minmax(0,1fr))] [&_dialog_nav]:grid [&_dialog_nav]:gap-2 [&_dialog_nav]:mb-4 [&_dialog_nav_a]:pt-1.5 [&_dialog_nav_a]:pr-3.5 [&_dialog_nav_a]:pb-1.5 [&_dialog_nav_a]:pl-3.5 [&_dialog]:[border:1px_solid_var(--pb-border)] [&_dialog]:rounded-[18px] [&_dialog]:pt-6 [&_dialog]:pr-6 [&_dialog]:pb-6 [&_dialog]:pl-6 [&_dialog]:max-w-[min(440px,_90vw)] [&_dialog]:[overflow-wrap:anywhere] [&_dialog::backdrop]:[background:var(--pb-overlay)] [&_button]:cursor-pointer [&_select]:cursor-pointer [&_:is(a,_button,_select)]:[transition:color_120ms_ease,_background-color_120ms_ease,_border-color_120ms_ease] [@media(prefers-reduced-motion:_reduce)]:[transition:none]",
        className,
      )}
    />
  );
}

export function Side({ className, ...props }: ComponentProps<'aside'>) {
  return (
    <aside
      {...props}
      data-app-side
      className={cn(
        'max-[681px]:hidden',
        "[padding:var(--pb-shell-inset)_var(--pb-size-24)] flex flex-col gap-5 text-white min-h-0 [overflow:visible] relative [&_>_header]:[flex-shrink:0] [&_>_header]:h-12 [&_>_header]:items-center [&_>_header]:relative [&_>_nav]:min-h-0 [&_>_nav]:overflow-y-auto [&_>_nav]:[overscroll-behavior:contain] [&_>_nav]:[overflow-x:hidden] [&_>_nav]:w-full [&_>_nav]:[scrollbar-width:none] [&_header]:flex [&_header]:items-center [&_header]:gap-3 [&_header]:text-[length:var(--pb-font-18)] [&_header]:h-11 [&_header]:mb-1 [&_summary]:flex [&_summary]:items-center [&_summary]:gap-3 [&_summary]:pt-2.5 [&_summary]:pr-3.5 [&_summary]:pb-2.5 [&_summary]:pl-3.5 [&_summary]:min-h-11 [&_summary]:rounded-[10px] [&_summary]:w-full [&_summary]:[border:0] [&_summary]:bg-transparent [&_summary]:text-left [&_summary]:text-[length:var(--pb-font-14)] [&_summary]:font-medium [&_summary]:cursor-pointer [&_summary]:[list-style:none] [&_a]:no-underline [&_header_a]:text-inherit [&_details_p_a]:flex [&_details_p_a]:items-center [&_details_p_a]:justify-between [&_details_p_a]:pr-3 [&_details_p_a]:pt-2.5 [&_details_p_a]:pb-2.5 [&_details_p_a]:pl-3 [&_details_p_a]:min-h-11 [&_header_button]:ml-auto [&_header_button]:[border:0] [&_header_button]:[background:none] [&_header_button]:w-10 [&_header_button]:h-10 [&_header_button]:[flex:none] [&_header_button]:grid [&_header_button]:place-items-center [&_header_button]:rounded-[10px] [&_header_button]:text-[#a1a1aa] [&_small]:block [&_small]:text-[#c1c1c6] [&_b]:[overflow-wrap:anywhere] [&_nav]:grid [&_nav]:gap-0.5 [&_nav]:w-full [&_header_button:hover]:[background:#2a2a2e] [&_.active]:[background:#2a2a2e] [&_.active]:font-semibold [&_.active]:no-underline [&_details_p]:pl-8 [&_details_p]:text-[#ccc] [&_details_p]:mt-0 [&_details_p]:mr-0 [&_details_p]:mb-0 [&_details_p]:ml-0 [&_nav_a[aria-current='page']]:[background:var(--pb-surface-rail)] [&_nav_a[aria-current='page']]:rounded-[8px] [[data-compact='true']_&]:[padding:var(--pb-shell-inset)_var(--pb-size-8)] [[data-compact='true']_&]:items-center [[data-compact='true']_&_header]:flex-col [[data-compact='true']_&_header]:h-11 [[data-compact='true']_&_header]:gap-1 [[data-compact='true']_&_header]:justify-center [[data-compact='true']_&_header_button]:mt-0 [[data-compact='true']_&_header_button]:mr-0 [[data-compact='true']_&_header_button]:mb-0 [[data-compact='true']_&_header_button]:ml-0 [&_:is(a,_button):focus-visible]:[outline:2px_solid_white] [&_:is(a,_button):focus-visible]:[outline-offset:2px] [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:w-13 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:h-13 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:min-h-13 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:[box-sizing:border-box] [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:pt-2.5 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:pr-2.5 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:pb-2.5 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:pl-2.5 [[data-compact='true']_&_:is(.workspace,_.profile,_.navitem)]:[flex:none] [[data-compact='true']_&_>_nav]:w-13 [&_>_nav::-webkit-scrollbar]:hidden [[data-app-shell][data-compact='true']_&_>_header]:flex [[data-app-shell][data-compact='true']_&_>_header]:items-center [[data-app-shell][data-compact='true']_&_>_header]:justify-between [[data-app-shell][data-compact='true']_&_>_header]:gap-1 [[data-app-shell][data-compact='true']_&_>_header]:w-13 [[data-app-shell][data-compact='true']_&_>_header]:[flex-direction:row] [[data-app-shell][data-compact='true']_&_>_header]:min-w-0 [[data-app-shell][data-compact='true']_&_>_header]:max-w-13 [[data-app-shell][data-compact='true']_&_>_header]:[margin-inline:0]",
        className,
      )}
    />
  );
}

export function Main({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      {...props}
      data-app-main
      className={cn(
        'max-[681px]:mt-2 max-[681px]:mr-2 max-[681px]:mb-2 max-[681px]:ml-2 max-[681px]:pt-5 max-[681px]:pr-4 max-[681px]:pb-5 max-[681px]:pl-4',
        "[&:has(_>_[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_)]:pt-0 [&:has(_>_[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_)]:pr-0 [&:has(_>_[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_)]:pb-0 [&:has(_>_[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_)]:pl-0",
        "[margin:var(--pb-shell-inset)_0] bg-background rounded-[18px] overflow-auto min-w-0 pt-8 pr-8 pb-8 pl-8 flex flex-col gap-6 [&[data-content-workspace='false']]:[padding-inline:40px] max-[681px]:[&[data-content-workspace='false']]:[padding-inline:16px] [&:not(:has(>_[data-workspace]))_h1]:[margin:0] [&:not(:has(>_[data-workspace]))_h1]:leading-[1.25] [&:not(:has(>_[data-workspace]))_h1]:text-[length:var(--pb-font-32)] [&:not(:has(>_[data-workspace]))_h1]:[letter-spacing:-0.02em] [&:not(:has(>_[data-workspace]))_h2]:[margin:0] [&:not(:has(>_[data-workspace]))_h2]:text-[length:var(--pb-font-17)] [&:not(:has(>_[data-workspace]))_h2]:font-bold [&:not(:has(>_[data-workspace]))_h3]:[margin:0] [&:not(:has(>_[data-workspace]))_p]:[margin:0] [&_>_header]:mb-[-8px] [&_header_p]:text-muted-foreground [&_header_p]:mb-1 [&_header_p]:text-[length:var(--pb-font-12)] [&_header_p]:leading-[22px] [&_small]:text-muted-foreground [&_>_section_>_h2_>_small]:text-[length:var(--pb-font-12)] [&_>_section_>_h2_>_small]:font-medium [&:has(>_[data-page='account-settings'])]:block [&:has(>_[data-page='account-settings'])]:pt-0 [&:has(>_[data-page='account-settings'])]:pr-0 [&:has(>_[data-page='account-settings'])]:pb-0 [&:has(>_[data-page='account-settings'])]:pl-0 max-[681px]:[&:has(>_[data-page='account-settings'])_>_.menuToggle]:mt-4 max-[681px]:[&:has(>_[data-page='account-settings'])_>_.menuToggle]:mr-4 max-[681px]:[&:has(>_[data-page='account-settings'])_>_.menuToggle]:mb-0 max-[681px]:[&:has(>_[data-page='account-settings'])_>_.menuToggle]:ml-4",
        "min-[1101px]:[&:has(>_[data-view='문서_작성'])]:h-[100vh] min-[1101px]:[&:has(>_[data-view='문서_작성'])]:[margin-block:0] min-[1101px]:[&:has(>_[data-view='문서_작성'])]:pt-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:pr-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:pb-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:pl-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:gap-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:min-h-0 min-[1101px]:[&:has(>_[data-view='문서_작성'])]:overflow-hidden",
        'min-[1101px]:has-[>[data-document-view=read]]:p-0 min-[1101px]:has-[>[data-document-view=read]]:gap-0 min-[1101px]:has-[>[data-document-view=read]]:min-h-0 min-[1101px]:has-[>[data-document-view=read]]:overflow-hidden',
        className,
      )}
    />
  );
}

export function Rail({ className, ...props }: ComponentProps<'aside'>) {
  return (
    <aside
      {...props}
      data-app-rail
      className={cn(
        'max-[681px]:hidden',
        'flex flex-col items-center gap-3 [padding:var(--pb-shell-inset)_0] text-white [&_button]:[background:var(--pb-surface-rail)] [&_button]:w-12 [&_button]:h-12 [&_button]:[border:0] [&_button]:rounded-[14px] [&_button]:grid [&_button]:place-items-center [&_button]:text-[length:var(--pb-font-18)] [&_:is(a,_button):focus-visible]:[outline:2px_solid_white] [&_:is(a,_button):focus-visible]:[outline-offset:2px] [&_:is(.tool,_button)]:w-8 [&_:is(.tool,_button)]:h-8 [&_:is(.tool,_button)]:rounded-[10px]',
        className,
      )}
    />
  );
}
