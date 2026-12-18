import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  discoveryFilterChips:
    "[[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:flex [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:flex-wrap [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:gap-2 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:min-h-8.5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:[border:1px_solid_var(--pb-border)] [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:rounded-[999px] [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:bg-white [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:pt-1.5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:pr-3.5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:pb-1.5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:pl-3.5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:text-sm [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:leading-[20px] [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:font-normal [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button]:whitespace-nowrap [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button:hover]:bg-muted [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button[aria-pressed='true']]:text-white [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button[aria-pressed='true']]:bg-foreground [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button[aria-pressed='true']]:border-foreground [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_button[aria-pressed='true']]:font-semibold max-[761px]:[[data-workspace][data-view='통합_검색']_&]:gap-1.5 max-[761px]:[[data-workspace][data-view='통합_검색']_&_button]:[padding-inline:11px]",
  discoveryEmpty:
    "[[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:min-h-60 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:pt-12 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:pr-5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:pb-12 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:pl-5 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:text-center [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:grid [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:justify-items-center [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:content-center [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:gap-3 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&]:text-muted-foreground [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:text-xl [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:text-foreground [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:[overflow-wrap:anywhere] [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:mt-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:mr-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:mb-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_h2]:ml-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_p]:text-sm [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_p]:mt-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_p]:mr-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_p]:mb-0 [[data-workspace]:is([data-view='통합_검색'],_[data-view='알림'])_&_p]:ml-0",
  searchPage:
    'mx-auto w-full max-w-[1040px] self-center @container/search max-md:px-4! max-md:pt-1! [&>header]:mb-5',
  searchTabs:
    'flex min-w-0 flex-wrap items-center gap-x-5 border-b border-border [&>button]:relative [&>button]:rounded-lg [&>button]:-mb-px [&>button]:flex [&>button]:min-h-11 [&>button]:cursor-pointer [&>button]:items-center [&>button]:gap-1.5 [&>button]:border-0 [&>button]:bg-transparent [&>button]:px-0.5 [&>button]:text-sm [&>button]:font-medium [&>button]:text-muted-foreground [&>button:hover]:text-foreground [&>button[aria-pressed=true]]:after:absolute [&>button[aria-pressed=true]]:after:inset-x-0 [&>button[aria-pressed=true]]:after:bottom-0 [&>button[aria-pressed=true]]:after:h-0.5 [&>button[aria-pressed=true]]:after:rounded-full [&>button[aria-pressed=true]]:after:bg-primary [&>button[aria-pressed=true]]:font-bold [&>button[aria-pressed=true]]:text-primary [&_button_span]:text-xs',
  searchEmpty:
    'flex min-h-64 flex-col items-center justify-center gap-2 px-4 py-10 text-center text-muted-foreground [&_h2]:m-0 [&_h2]:mt-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:[overflow-wrap:anywhere] [&_p]:m-0 [&_p]:text-sm [&_p]:leading-relaxed',
  discoverySearchForm:
    'relative flex min-w-0 items-center gap-2 rounded-2xl border border-solid border-border bg-white py-2 pr-2 pl-4 text-muted-foreground shadow-[0_2px_8px_#22161b08] transition-shadow focus-within:border-primary/60 focus-within:ring-3 focus-within:ring-primary/10 [&>svg]:shrink-0 [&>input]:h-10 [&>input]:min-w-0 [&>input]:flex-1 [&>input]:border-0 [&>input]:bg-transparent [&>input]:px-1 [&>input]:text-[16px] [&>input]:text-foreground [&>input]:outline-none [&>input]:placeholder:text-muted-foreground',
  searchSubmit:
    'inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-0 bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary/90',
  searchClose:
    'inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent px-2 text-xs text-muted-foreground hover:bg-muted [&>span]:hidden @min-[540px]/search:[&>span]:inline',
  discoveryRecent:
    'absolute inset-x-0 top-[calc(100%+8px)] z-20 grid rounded-xl border border-border bg-white p-2 shadow-lg [&>p]:m-2 [&>p]:text-xs [&>button]:flex [&>button]:cursor-pointer [&>button]:items-center [&>button]:gap-2 [&>button]:rounded-md [&>button]:border-0 [&>button]:bg-white [&>button]:p-3 [&>button]:text-left [&>button]:text-sm [&>button]:[overflow-wrap:anywhere] [&>button:hover]:bg-muted',
  discoverySearchControls: 'mt-4 mb-6 grid min-w-0 gap-4',
  discoverySearchFilters:
    'flex flex-wrap items-center gap-2 [&>select]:h-9 [&>select]:max-w-full [&>select]:rounded-lg [&>select]:border-0 [&>select]:bg-muted [&>select]:px-3 [&>select]:text-sm [&>button[data-slot=form-select]]:w-auto [&>button[data-slot=form-select]]:min-w-28 [&>button[data-slot=form-select]]:text-sm',
  discoveryResults:
    'min-w-0 [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0 [&_li]:m-0 [&_li]:border-b [&_li]:border-border/60 [&_li]:p-0',
  discoveryResult:
    'group flex min-w-0 items-center gap-3 rounded-lg px-1 py-4 text-foreground no-underline transition-colors visited:text-foreground hover:bg-muted/50 @min-[560px]/search:gap-4 @min-[560px]/search:px-3 [&>div]:min-w-0 [&>div]:flex-1 [&_h2]:m-0 [&_h2]:line-clamp-2 [&_h2]:text-[15px] [&_h2]:leading-snug [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:[overflow-wrap:anywhere] [&_p]:m-0 [&_p]:mt-1 [&_p]:line-clamp-2 [&_p]:text-sm [&_p]:text-muted-foreground',
  discoveryItemIcon:
    'grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground',
  searchMatch: 'rounded-sm bg-[#ffedbb] px-0.5 font-semibold text-inherit',
  discoveryResultMeta:
    'mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]',
  discoveryStatus: 'font-medium text-foreground',
  discoverySearchNote:
    'm-0 mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground',
  notificationHeading:
    'mb-5 flex flex-wrap items-center justify-between gap-3 [&_p]:text-sm [&_p]:text-muted-foreground [&>div:last-child]:flex [&>div:last-child]:gap-2 [&_button]:text-xs [&_a]:text-xs',
  notificationFilters: "[[data-workspace][data-view='알림']_&]:mb-4.5",
  notificationList:
    'overflow-hidden rounded-2xl border border-border/60 [&>h3]:bg-muted/50 [&>h3]:px-5 [&>h3]:py-3 [&>h3]:text-xs [&>h3]:font-medium [&>h3]:text-muted-foreground [&_ul]:m-0 [&_ul]:list-none [&_ul]:p-0 [&_li+li]:border-t [&_li+li]:border-border/50',
  notificationRow:
    'flex items-center gap-4 px-5 py-5 text-foreground no-underline transition-colors hover:bg-muted/50 data-[read=false]:bg-primary/[0.025] [&[data-read=false]_h4]:font-semibold max-sm:flex-wrap',
  notificationIcon:
    "[[data-workspace][data-view='알림']_&]:grid [[data-workspace][data-view='알림']_&]:place-items-center [[data-workspace][data-view='알림']_&]:[flex:0_0_38px] [[data-workspace][data-view='알림']_&]:h-9.5 [[data-workspace][data-view='알림']_&]:rounded-[12px]",
  review:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#526273] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#eef1f4] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#526273]",
  comment:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#7747e9] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#f1ebff] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#7747e9]",
  rejected:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#b45317] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#fff1e7] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#b45317]",
  member:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#1c865a] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#eaf6ef] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#1c865a]",
  confirmed:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#1c865a] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#eaf6ef] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#1c865a]",
  report:
    "[[data-workspace][data-view='알림']_.notificationIcon&]:text-[#4052b0] [[data-workspace][data-view='알림']_.notificationIcon&]:[background:#eef0ff] [[data-workspace][data-view='알림']_.notificationKind&]:text-[#4052b0]",
  notificationCopy:
    'min-w-0 flex-1 [&>div]:mb-1 [&>div]:flex [&>div]:flex-wrap [&>div]:gap-2 [&>div]:text-xs [&_time]:text-muted-foreground/70 [&_h4]:text-sm [&_h4]:font-medium [&_h4]:leading-relaxed [&_p]:mt-1 [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-muted-foreground',
  notificationActionLabel:
    "[[data-workspace][data-view='알림']_&]:[flex-shrink:0] [[data-workspace][data-view='알림']_&]:[border:1px_solid_var(--pb-border)] [[data-workspace][data-view='알림']_&]:rounded-[11px] [[data-workspace][data-view='알림']_&]:pt-2 [[data-workspace][data-view='알림']_&]:pr-3.5 [[data-workspace][data-view='알림']_&]:pb-2 [[data-workspace][data-view='알림']_&]:pl-3.5 [[data-workspace][data-view='알림']_&]:bg-white [[data-workspace][data-view='알림']_&]:text-xs [[data-workspace][data-view='알림']_&]:font-medium max-[761px]:[[data-workspace][data-view='알림']_&]:[order:4] max-[761px]:[[data-workspace][data-view='알림']_&]:ml-12",
  notificationUnread:
    'size-1.5 shrink-0 rounded-full [[data-read=false]_&]:bg-primary',
  menuToggle:
    "max-[681px]:[[data-app-main]:has([data-view='통합_검색'],_[data-view='알림'])_>_&]:mt-5 max-[681px]:[[data-app-main]:has([data-view='통합_검색'],_[data-view='알림'])_>_&]:mr-4 max-[681px]:[[data-app-main]:has([data-view='통합_검색'],_[data-view='알림'])_>_&]:mb-0 max-[681px]:[[data-app-main]:has([data-view='통합_검색'],_[data-view='알림'])_>_&]:ml-4",
};

export function searchClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
