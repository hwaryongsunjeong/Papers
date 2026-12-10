import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  librarySearch:
    "[[data-workspace]_&]:flex [[data-workspace]_&]:items-center [[data-workspace]_&]:gap-2.5 [[data-workspace]_&]:[border:1px_solid_var(--pb-border)] [[data-workspace]_&]:rounded-[12px] [[data-workspace]_&]:pl-3.5 [[data-workspace]_&]:text-muted-foreground max-[541px]:[[data-workspace]_&]:w-full [[data-workspace]_&_input]:[border:0] [[data-workspace]_&_input]:bg-transparent [[data-workspace]_&_input]:min-w-0 [[data-workspace]_&_input]:w-57.5 max-[541px]:[[data-workspace]_&_input]:w-full [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:min-h-11 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:w-70 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryHead_&_input]:[border:0] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryHead_&_input]:w-full",
  libraryBanner:
    "[[data-workspace]_&]:no-underline [[data-workspace]_&]:[background:linear-gradient(90deg,_#fff8eef2_5%,_transparent_85%),_url('/images/templates-banner.webp')_center_57%_/_cover] [[data-workspace]_&]:p-10 max-[701px]:[[data-workspace]_&]:p-4 max-[701px]:[[data-workspace]_&]:min-h-24 max-[701px]:[[data-workspace]_&]:h-auto max-[701px]:[[data-workspace]_&]:flex max-[701px]:[[data-workspace]_&]:items-center max-[701px]:[[data-workspace]_&]:gap-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:[margin-inline:8px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:min-h-45 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:[border:0] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:rounded-[20px] max-[701px]:[[data-workspace]_&_h2]:text-base max-[701px]:[[data-workspace]_&_h2]:leading-[1.5] max-[701px]:[[data-workspace]_&_h2]:[flex:1] max-[701px]:[[data-workspace]_&_h2]:mt-0 max-[701px]:[[data-workspace]_&_h2]:mr-0 max-[701px]:[[data-workspace]_&_h2]:mb-0 max-[701px]:[[data-workspace]_&_h2]:ml-0",
  libraryLayout: 'min-w-0',
  galleryCardWrap: '[[data-workspace]_&]:relative [[data-workspace]_&]:min-w-0',
  card: "[[data-workspace]_.galleryCardWrap_>_&]:w-full [[data-workspace]_.galleryCardWrap_>_&]:h-full [[data-workspace]_.galleryCardWrap_>_&]:text-left [[data-workspace]_.galleryCardWrap_>_&]:[transition:box-shadow_180ms,_transform_180ms] [[data-workspace]_.galleryCardWrap_>_&[aria-pressed='true']]:border-primary [[data-workspace]_.galleryCardWrap_>_&[aria-pressed='true']]:[box-shadow:0_0_0_1px_var(--pb-brand)] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:[box-shadow:0_2px_3px_#18181b08] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:[border-color:var(--pb-border-subtle)] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:[transition:border-color_120ms_ease] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&:hover]:[border-color:#d4d4d8] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&[aria-pressed='true']]:border-primary [[data-workspace]_.galleryCardWrap_>_&:hover]:bg-white [[data-workspace]_.galleryCardWrap_>_&:hover]:[box-shadow:0_8px_24px_#18181b16] [[data-workspace]_.galleryCardWrap_>_&:hover]:[transform:translateY(-2px)]",
  galleryStar:
    '[[data-workspace]_&]:absolute [[data-workspace]_&]:right-3 [[data-workspace]_&]:top-3 [[data-workspace]_&]:w-8 [[data-workspace]_&]:h-8 [[data-workspace]_&]:grid [[data-workspace]_&]:place-items-center [[data-workspace]_&]:rounded-[9px] [[data-workspace]_&]:[border:1px_solid_var(--pb-border-subtle)] [[data-workspace]_&]:bg-white [[data-workspace]_&]:text-muted-foreground [[data-workspace]_&]:[opacity:1] [[data-workspace]_&]:[transition:opacity_0.15s] [[data-workspace]_&]:[box-shadow:0_2px_6px_#18181b0a] [[data-workspace]_&]:min-h-8 [[data-workspace]_&]:p-0 [[data-workspace]_.galleryCardWrap:hover_&]:[opacity:1] [[data-workspace]_.galleryCardWrap:focus-within_&]:[opacity:1]',
  isStarred:
    '[[data-workspace]_.galleryStar&]:[opacity:1] [[data-workspace]_.galleryStar&]:text-[#f5b301] [.libraryPreviewNav_&]:text-[#f5b301]',
  newTemplate:
    '[[data-workspace]_&]:flex [[data-workspace]_&]:flex-col [[data-workspace]_&]:justify-center [[data-workspace]_&]:gap-4 [.gallery_>_&]:min-h-61 [.gallery_>_&]:rounded-[20px]',
  libraryEmpty:
    '[[data-workspace]_&]:[grid-column:1_/_-1] [[data-workspace]_&]:pt-12 [[data-workspace]_&]:pr-4 [[data-workspace]_&]:pb-12 [[data-workspace]_&]:pl-4 [[data-workspace]_&]:text-center [[data-workspace]_&_a]:inline-flex [[data-workspace]_&_a]:items-center [[data-workspace]_&_a]:gap-2 [[data-workspace]_&_a]:text-primary',
  libraryPreview:
    'sticky top-0 flex min-w-0 flex-col gap-0 rounded-xl bg-muted/60 p-4 text-xs h-[calc(100dvh-130px)] max-h-[calc(100dvh-130px)] overflow-hidden [&>h2]:mt-3 [&>h2]:mb-0 [&>h2]:text-xl [&>h2]:leading-snug [&>p]:my-3 [&>p]:text-xs [&>p]:leading-relaxed [&>p]:text-muted-foreground @max-[1000px]/workspace:static @max-[1000px]/workspace:[&[aria-label]]:order-first @max-[1000px]/workspace:h-[70dvh] @max-[1000px]/workspace:max-h-[70dvh]',
  libraryPreviewNav:
    '[[data-workspace]_&]:flex [[data-workspace]_&]:items-center [[data-workspace]_&]:gap-2 [[data-workspace]_&]:[flex-shrink:0] [[data-workspace]_&]:justify-between [&_>_div]:flex [&_button]:[border:0] [&_button]:shadow-none [&_button]:bg-transparent [[data-workspace]_&_button]:[border:0] [[data-workspace]_&_button]:bg-transparent [[data-workspace]_&_button]:shadow-none [[data-workspace]_&_button]:p-0 [[data-workspace]_&_button]:min-h-8 [[data-workspace]_&_button]:w-8 [[data-workspace]_&_button]:h-8',
  libraryPreviewBody:
    '[[data-workspace]_&]:min-h-0 [[data-workspace]_&]:flex-1 [[data-workspace]_&]:overflow-y-auto [[data-workspace]_&]:p-4 [[data-workspace]_&]:[border-top:1px_solid_var(--pb-border-subtle)] [[data-workspace]_&]:[background:#f5f5f7] [[data-workspace]_&]:[border:0] [[data-workspace]_&]:rounded-[18px] [[data-workspace]_&]:[overflow-x:hidden] [[data-workspace]_&_:is(h1,_h2,_h3)]:text-base',
  libraryPreviewActions:
    '[[data-workspace]_&]:[flex-shrink:0] [[data-workspace]_&]:mt-0 [[data-workspace]_&]:mr-0 [[data-workspace]_&]:mb-5 [[data-workspace]_&]:ml-0 [[data-workspace]_&]:pt-0 [[data-workspace]_&]:[border-top:1px_solid_var(--pb-border-subtle)] [[data-workspace]_&]:flex [[data-workspace]_&]:flex-wrap [[data-workspace]_&]:gap-2 [[data-workspace]_&]:[border:0] [[data-workspace]_&]:pr-0 [[data-workspace]_&]:pb-0 [[data-workspace]_&]:pl-0 [[data-workspace]_&_>_:first-child]:[flex:1] [[data-workspace]_&_>_div_>_button]:w-full [&_a]:w-full [&_a]:text-white [&_a]:h-8 [&_a]:min-h-8 [&_a]:py-0 [&_a]:text-xs [&_small]:block [&_small]:text-[#777784] [[data-workspace]_.libraryCanvas_&_a]:text-white',
  blockTasks:
    "[[data-workspace]_&]:grid [[data-workspace]_&]:gap-1.5 [[data-workspace]_&]:text-xs [[data-workspace]_&_>_div]:flex [[data-workspace]_&_>_div]:items-center [[data-workspace]_&_>_div]:gap-2 [[data-workspace]_&_>_div_>_span:first-child]:w-4 [[data-workspace]_&_>_div_>_span:first-child]:h-4 [[data-workspace]_&_>_div_>_span:first-child]:[border:1px_solid_#d4d4d8] [[data-workspace]_&_>_div_>_span:first-child]:rounded-[4px] [[data-workspace]_&_>_div_>_span:first-child]:grid [[data-workspace]_&_>_div_>_span:first-child]:place-items-center [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:min-w-60",
  checked:
    '[[data-workspace]_.blockTasks_>_div_>_&]:bg-primary [[data-workspace]_.blockTasks_>_div_>_&]:border-primary [[data-workspace]_.blockTasks_>_div_>_&]:text-white',
  miniDecision:
    '[[data-workspace]_&]:flex [[data-workspace]_&]:items-center [[data-workspace]_&]:gap-2.5 [[data-workspace]_&]:pt-3 [[data-workspace]_&]:pr-3.5 [[data-workspace]_&]:pb-3 [[data-workspace]_&]:pl-3.5 [[data-workspace]_&]:rounded-[10px] [[data-workspace]_&]:bg-white [[data-workspace]_&]:[border:1px_solid_var(--pb-border)] [[data-workspace]_&]:text-xs [[data-workspace]_&]:w-full [[data-workspace]_&_>_span]:pt-[3px] [[data-workspace]_&_>_span]:pr-2 [[data-workspace]_&_>_span]:pb-[3px] [[data-workspace]_&_>_span]:pl-2 [[data-workspace]_&_>_span]:bg-primary [[data-workspace]_&_>_span]:text-white [[data-workspace]_&_>_span]:rounded-[6px]',
  miniToggle:
    '[[data-workspace]_&]:flex [[data-workspace]_&]:items-center [[data-workspace]_&]:gap-2.5 [[data-workspace]_&]:pt-3 [[data-workspace]_&]:pr-3.5 [[data-workspace]_&]:pb-3 [[data-workspace]_&]:pl-3.5 [[data-workspace]_&]:rounded-[10px] [[data-workspace]_&]:bg-white [[data-workspace]_&]:[border:1px_solid_var(--pb-border)] [[data-workspace]_&]:text-xs [[data-workspace]_&]:w-full',
  miniQuote:
    '[[data-workspace]_&]:flex [[data-workspace]_&]:gap-2 [[data-workspace]_&]:[border-left:3px_solid_var(--pb-brand)] [[data-workspace]_&]:pt-2 [[data-workspace]_&]:pr-3.5 [[data-workspace]_&]:pb-2 [[data-workspace]_&]:pl-3.5 [[data-workspace]_&]:text-xs [[data-workspace]_&]:[font-style:italic] [.authoredThumb_&]:[border-left:2px_solid_var(--thumb-tone)] [.authoredThumb_&]:pl-[5px] [.authoredThumb_&]:mt-[5px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[5px] [.authoredThumb_&]:ml-0 [.authoredThumb_&]:text-[#52525b]',
  miniColumns:
    '[[data-workspace]_&_>_div]:w-[50%] [[data-workspace]_&_>_div]:p-3 [[data-workspace]_&_>_div]:[border:1px_dashed_#d4d4d8] [[data-workspace]_&_>_div]:rounded-[10px] [[data-workspace]_&_>_div]:bg-white [[data-workspace]_&_>_div_i]:block [[data-workspace]_&_>_div_i]:w-full [[data-workspace]_&_>_div_i]:h-[5px] [[data-workspace]_&_>_div_i]:[border:0] [[data-workspace]_&_>_div_i]:p-0 [[data-workspace]_&_>_div_i]:mb-1.5 [[data-workspace]_&_>_div_i]:[background:#e4e4e7] [[data-workspace]_&_>_div_i]:rounded-[4px] [[data-workspace]_&_>_div_i:first-child]:w-[60%] [[data-workspace]_&_>_div_i:first-child]:[background:#d4d4d8] [[data-workspace]_&_>_div_i:last-child]:w-[80%] [[data-workspace]_&_>_div_i:last-child]:mt-0 [[data-workspace]_&_>_div_i:last-child]:mr-0 [[data-workspace]_&_>_div_i:last-child]:mb-0 [[data-workspace]_&_>_div_i:last-child]:ml-0 [.authoredThumb_&]:flex [.authoredThumb_&]:gap-1.5 [.authoredThumb_&]:mt-[5px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[5px] [.authoredThumb_&]:ml-0',
  libraryHead:
    'mb-4 flex flex-wrap items-center justify-between gap-3 text-xs [&>div]:flex [&>div]:items-center [&>div]:gap-2 [&>p]:text-muted-foreground',
  button:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryBanner_&]:min-w-30 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryBanner_&]:min-h-11.5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryBanner_&]:justify-center [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryBanner_&]:gap-2 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.libraryBanner_&]:rounded-[14px] max-[701px]:[[data-workspace]_.libraryBanner_&]:[flex:none] max-[701px]:[[data-workspace]_.libraryBanner_&]:mt-0 max-[701px]:[[data-workspace]_.libraryBanner_&]:mr-0 max-[701px]:[[data-workspace]_.libraryBanner_&]:mb-0 max-[701px]:[[data-workspace]_.libraryBanner_&]:ml-0 max-[701px]:[[data-workspace]_.libraryBanner_&]:pt-2.5 max-[701px]:[[data-workspace]_.libraryBanner_&]:pr-3 max-[701px]:[[data-workspace]_.libraryBanner_&]:pb-2.5 max-[701px]:[[data-workspace]_.libraryBanner_&]:pl-3 max-[701px]:[[data-workspace]_.libraryBanner_&]:text-xs max-[701px]:[[data-workspace]_.libraryBanner_&]:min-h-10",
  libraryFilters:
    'my-4 min-w-0 max-w-full overflow-x-auto overscroll-x-contain pb-2 [&_[role=tablist]]:flex [&_[role=tablist]]:w-max [&_[role=tablist]]:flex-nowrap [&_[role=tablist]]:gap-1.5 [&_[role=tablist]]:bg-transparent [&_[role=tablist]]:p-0 [&_[role=tab]]:h-8 [&_[role=tab]]:shrink-0 [&_[role=tab]]:flex-none [&_[role=tab]]:px-3 [&_[role=tab]]:text-xs',
  gallery:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:gap-6 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&]:[row-gap:26px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&_footer_h3]:text-base [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&_footer_h3]:leading-[24px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&_footer_>_small:last-child]:text-xs [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_&_footer_>_small:last-child]:leading-[18px] [[data-workspace]_.libraryCanvas_&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [[data-workspace]_.libraryCanvas_&]:gap-6 max-[541px]:[[data-workspace]_.libraryCanvas_&]:[grid-template-columns:1fr] min-[541px]:max-[1501px]:[[data-workspace]_.libraryCanvas_&]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]",
  sheet:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:max-w-42 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:[border:0]",
  preview:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.templates_&]:pt-6 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pt-5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pr-8 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pb-5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pl-8 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:h-37.5 [[data-gallery-card]_&:has(.templateThumb)]:pt-4.5 [[data-gallery-card]_&:has(.templateThumb)]:pr-5.5 [[data-gallery-card]_&:has(.templateThumb)]:pb-0 [[data-gallery-card]_&:has(.templateThumb)]:pl-5.5 [[data-gallery-card]_&:has(.templateThumb)]:overflow-hidden [[data-workspace]_.gallery_&:has(.authoredThumb)]:block [[data-workspace]_.gallery_&:has(.authoredThumb)]:items-start [[data-workspace]_.gallery_&:has(.authoredThumb)]:justify-start",
  templates:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:h-26.5",
  blocks:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:h-17.5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:pt-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:pr-4 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:pb-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:pl-4 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery&_footer]:gap-0.5",
  blockLabels:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:rounded-[4px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:pt-[3px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:pr-[7px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:pb-[3px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:pl-[7px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:text-xs [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_>_span]:font-semibold",
  miniTable:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:max-w-94 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:border-separate [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&]:[border-spacing:0] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_th]:[background:#f8f8fa] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_td]:[border-top:1px_solid_var(--pb-border-subtle)] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:text-xs [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:pt-[7px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:pr-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:pb-[7px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:pl-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery_&_:is(th,_td)]:text-left [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:rounded-[9px] [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:overflow-hidden [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:[border:1px_solid_var(--pb-border)] [.authoredThumb_&]:[table-layout:fixed] [.authoredThumb_&]:w-full [.authoredThumb_&]:mt-[5px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[5px] [.authoredThumb_&]:ml-0 [.authoredThumb_&]:border-collapse [.authoredThumb_&_td]:text-xs [.authoredThumb_&_td]:leading-[1.5] [.authoredThumb_&_td]:p-[3px] [.authoredThumb_&_td]:[overflow-wrap:anywhere] [.authoredThumb_&_td]:whitespace-normal",
  snippet:
    "[[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pt-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pr-3.5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pb-3 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:pl-3.5 [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:text-xs [[data-workspace]:is([data-view='템플릿'],_[data-view='블록'])_.gallery.blocks_&]:rounded-[10px]",
  newTemplateIcon:
    '[&]:grid [&]:place-items-center [&]:w-11 [&]:h-11 [&]:[background:#f5f5f7] [&]:rounded-[16px] [&]:text-[#71717a]',
  templateThumb:
    '[&]:w-full [&]:min-h-45 [&]:p-3.5 [&]:[border:1px_solid_#ececef] [&]:rounded-[8px_8px_0_0] [&]:bg-white [&]:[box-shadow:0_2px_10px_#18181b0a] [&]:text-left [&]:text-[#52525b] [&]:overflow-hidden [&_i]:block [&_i]:h-[3px] [&_i]:w-[88%] [&_i]:[background:#e7e7eb] [&_i]:rounded-[2px] [&_i:last-child]:w-[66%] [&_table]:w-full [&_table]:border-collapse [&_table]:[table-layout:fixed] [&_table]:mt-[5px] [&_table]:mr-0 [&_table]:mb-[5px] [&_table]:ml-0 [&_td]:[border:1px_solid_#e6e6eb] [&_td]:text-xs [&_td]:h-[15px] [&_td]:pt-0.5 [&_td]:pr-[3px] [&_td]:pb-0.5 [&_td]:pl-[3px] [&_td]:whitespace-nowrap [&_td]:overflow-hidden [&_td]:[text-overflow:ellipsis] [&_tr:first-child]:[background:color-mix(in_srgb,_var(--thumb-tone)_9%,_white)] [&_tr:first-child]:text-[var(--thumb-tone)] [&_tr:first-child]:font-bold',
  thumbTitle:
    '[&]:block [&]:text-xs [&]:text-[#27272a] [&]:leading-[1.4] [&]:mb-[9px] [&]:overflow-hidden [&]:whitespace-nowrap [&]:[text-overflow:ellipsis]',
  tabs: '[.libraryFilters_&]:[row-gap:8px] max-[701px]:[.libraryFilters_&]:flex-nowrap! max-[701px]:[.libraryFilters_&]:overflow-x-auto max-[701px]:[.libraryFilters_&]:justify-start max-[701px]:[.libraryFilters_&]:max-w-full max-[701px]:[.libraryFilters_&]:pb-1 max-[701px]:[.libraryFilters_&_>_button]:[flex:none]',
  libraryCanvas:
    'grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(340px,26%)] items-start gap-5 @max-[1000px]/workspace:grid-cols-1',
  libraryCollection: '[&]:min-w-0',
  libraryPermissionNotice:
    '[.libraryPreviewActions_&]:[flex:0_0_100%] [.libraryPreviewActions_&]:min-w-0 [.libraryPreviewActions_&]:mt-0 [.libraryPreviewActions_&]:mr-0 [.libraryPreviewActions_&]:mb-0 [.libraryPreviewActions_&]:ml-0 [.libraryPreviewActions_&]:pt-3.5 [.libraryPreviewActions_&]:pr-4 [.libraryPreviewActions_&]:pb-3.5 [.libraryPreviewActions_&]:pl-4 [.libraryPreviewActions_&]:[border:1px_solid_#e8e3e6] [.libraryPreviewActions_&]:rounded-[12px] [.libraryPreviewActions_&]:[background:#faf7f8] [.libraryPreviewActions_&]:text-[#66545b] [.libraryPreviewActions_&]:text-sm [.libraryPreviewActions_&]:leading-[1.7] [.libraryPreviewActions_&]:[overflow-wrap:anywhere]',
  libraryPreviewCaption:
    '[&]:text-[#858591] [&]:text-xs [&]:font-semibold [&]:mt-2 [&]:mr-0 [&]:mb-3 [&]:ml-0',
  libraryRecommendation:
    '[&]:text-[#858591] [&]:text-xs [&]:font-semibold [&]:mt-2 [&]:mr-0 [&]:mb-3 [&]:ml-0',
  libraryPaper:
    '[&]:bg-white [&]:rounded-[12px] [&]:[box-shadow:0_2px_6px_#18181b0a] [&]:pt-6 [&]:pr-3.5 [&]:pb-6 [&]:pl-3.5 [&]:min-w-0 [&]:overflow-hidden [&_>_h3]:mt-0 [&_>_h3]:mr-3 [&_>_h3]:mb-5 [&_>_h3]:ml-3 [&_>_h3]:text-xl [&_table]:w-full! [&_table]:min-w-0! [&_table]:[table-layout:fixed] [&_:is(td,_th)]:min-w-0! [&_:is(td,_th)]:w-auto! [&_:is(td,_th)]:pt-[5px]! [&_:is(td,_th)]:pr-[5px]! [&_:is(td,_th)]:pb-[5px]! [&_:is(td,_th)]:pl-[5px]! [&_:is(td,_th)]:[overflow-wrap:anywhere] [&_:is(td,_th)]:text-xs',
  'bn-container': '[.libraryPaper_&]:min-w-0 [.libraryPaper_&]:max-w-full',
  'bn-editor':
    '[.libraryPaper_&]:min-w-0 [.libraryPaper_&]:max-w-full [.libraryPaper_&]:[padding-inline:12px] [.libraryPaper_&]:text-xs [.templateComposerEditor_&]:max-w-225 [.templateComposerEditor_&]:[margin-inline:auto] [.templateComposerEditor_&]:[padding-block:32px] [.libraryPaper.documentCanvas_&]:text-base',
  'bn-block-content':
    '[.libraryPaper_&]:min-w-0 [.libraryPaper_&]:[overflow-wrap:anywhere]',
  libraryLoadMore: '[&]:text-center [&]:p-6',
  templateComposer:
    '[&]:grid [&]:[grid-template-columns:minmax(0,_1fr)_300px] [&]:gap-5 [&]:min-h-[65dvh] max-[1001px]:[&]:[grid-template-columns:1fr] [.templateComposerDialog_&]:h-[calc(90dvh_-_130px)] max-[1001px]:[.templateComposerDialog_&]:h-auto',
  templateComposerEditor:
    '[&]:min-w-0 [&]:overflow-auto [&]:[border:1px_solid_#e4e4e8] [&]:rounded-[14px] [&]:p-5 max-[1001px]:[&]:max-h-[55dvh] [&_>_div]:[border:0] [.templateComposerDialog_&]:p-0 [&_>_p]:pt-0 [&_>_p]:pr-5 [&_>_p]:pb-0 [&_>_p]:pl-5',
  templateComposerMeta:
    '[&]:flex [&]:flex-col [&]:[border:1px_solid_#e4e4e8] [&]:rounded-[14px] [&]:p-5 [&]:gap-4 [&_textarea]:min-h-35',
  templateComposerDialog: 'max-[1001px]:[&]:max-w-[calc(100vw_-_24px)]',
  inviteEmailBox:
    '[:is(.librarySearch,_.reportSearch,_&):focus-within]:[border-color:#a6858d] [:is(.librarySearch,_.reportSearch,_&):focus-within]:[box-shadow:0_0_0_2px_#7a1f2e12] [:is(.librarySearch,_.reportSearch,_&)_input:focus]:[outline:none]! [:is(.librarySearch,_.reportSearch,_&)_input:focus]:shadow-none!',
  writeFormattingToolbar:
    '[.templateComposerEditor_&]:sticky [.templateComposerEditor_&]:top-0 [.templateComposerEditor_&]:z-[10] [.templateComposerEditor_&]:bg-white [.templateComposerEditor_&]:[border-bottom:1px_solid_#e4e4e8] [.templateComposerEditor_&]:p-3 [.templateComposerEditor_&]:flex [.templateComposerEditor_&]:gap-1 [.templateComposerEditor_&_button]:w-9 [.templateComposerEditor_&_button]:h-9 [.templateComposerEditor_&_button]:p-0',
  miniDocument: '[.authoredThumb_&]:text-xs [.authoredThumb_&]:leading-[1.5]',
  miniHeading:
    '[.authoredThumb_&]:block [.authoredThumb_&]:text-xs [.authoredThumb_&]:mt-[5px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[3px] [.authoredThumb_&]:ml-0 [.authoredThumb_&]:text-[#27272a]',
  miniParagraph:
    '[.authoredThumb_&]:mt-[3px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[3px] [.authoredThumb_&]:ml-0 [.authoredThumb_&]:text-[#71717a]',
  miniImage:
    '[.authoredThumb_&]:block [.authoredThumb_&]:w-full [.authoredThumb_&]:h-auto [.authoredThumb_&]:max-h-[93px] [.authoredThumb_&]:[object-fit:contain] [.authoredThumb_&]:mt-[5px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[5px] [.authoredThumb_&]:ml-0 [.authoredThumb_&]:rounded-[3px]',
  miniColumn: '[.authoredThumb_&]:[flex:1] [.authoredThumb_&]:min-w-0',
  miniPanel:
    '[.authoredThumb_&]:[border-left:2px_solid_#8aa8d0] [.authoredThumb_&]:[background:#eef5fc] [.authoredThumb_&]:pt-1 [.authoredThumb_&]:pr-[5px] [.authoredThumb_&]:pb-1 [.authoredThumb_&]:pl-[5px] [.authoredThumb_&]:mt-1 [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-1 [.authoredThumb_&]:ml-0 [.authoredThumb_&]:rounded-[2px]',
  'miniPanel-warning':
    '[.authoredThumb_&]:[background:#fff4e8] [.authoredThumb_&]:[border-color:#e5a063]',
  'miniPanel-success':
    '[.authoredThumb_&]:[background:#edf7ef] [.authoredThumb_&]:[border-color:#78ad87]',
  'miniPanel-note':
    '[.authoredThumb_&]:[background:#f3effb] [.authoredThumb_&]:[border-color:#a28abd]',
  miniCheck:
    '[.authoredThumb_&]:flex [.authoredThumb_&]:[align-items:start] [.authoredThumb_&]:gap-1 [.authoredThumb_&]:mt-[3px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[3px] [.authoredThumb_&]:ml-0',
  miniCode:
    '[.authoredThumb_&]:whitespace-pre-wrap [.authoredThumb_&]:p-[5px] [.authoredThumb_&]:rounded-[3px] [.authoredThumb_&]:[background:#f1f5f9] [.authoredThumb_&]:text-xs',
  miniList:
    '[.authoredThumb_&]:mt-[3px] [.authoredThumb_&]:mr-0 [.authoredThumb_&]:mb-[3px] [.authoredThumb_&]:ml-0',
  miniStatus:
    '[.authoredThumb_&]:inline-block [.authoredThumb_&]:[background:#fef3c7] [.authoredThumb_&]:rounded-[3px] [.authoredThumb_&]:pt-0.5 [.authoredThumb_&]:pr-1 [.authoredThumb_&]:pb-0.5 [.authoredThumb_&]:pl-1',
  authoredThumb: '[&]:[flex:0_0_100%] [&]:self-start',
  libraryDocumentViewport: '[&]:w-full [&]:min-w-0 [&]:overflow-hidden',
  documentCanvas:
    '[.libraryPaper&]:w-160 [.libraryPaper&]:max-w-[none] [.libraryPaper&]:pt-8 [.libraryPaper&]:pr-6 [.libraryPaper&]:pb-8 [.libraryPaper&]:pl-6 [[data-workspace]_.libraryPaper&_:is(h1,_h2,_h3)]:text-2xl [.libraryPaper&_[data-editor-block=column]]:p-3 [.libraryPaper&_[data-editor-block=column]]:[border:0] [.libraryPaper&_:is(td,_th)]:text-sm [.libraryPaper&_:is(td,_th)]:pt-2! [.libraryPaper&_:is(td,_th)]:pr-2! [.libraryPaper&_:is(td,_th)]:pb-2! [.libraryPaper&_:is(td,_th)]:pl-2! [.libraryPaper&_[data-editor-block=panel]]:p-3 [.libraryPaper&_[data-editor-block=panel]]:gap-2 [.libraryPaper&_[data-editor-block=panel]_:is(h2,_h3)]:text-xl',
  libraryIntro:
    '[&_ol]:my-5 [&_ol]:grid [&_ol]:gap-3 [&_ol]:pl-4 [&_ol]:text-xs [&_ol]:leading-relaxed [&_ol]:text-muted-foreground [&_h3]:text-xs [&_section]:border-t [&_section]:border-border [&_section]:pt-3 [&_section>button]:my-1 [&_section>button]:flex [&_section>button]:w-full [&_section>button]:justify-between [&_section>button]:rounded-lg [&_section>button]:border-0 [&_section>button]:bg-white [&_section>button]:p-2 [&_section>button]:text-left [&_section>button]:text-xs',
  libraryIntroIcon:
    'mb-3 grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground [&_svg]:size-5 @max-[1000px]/workspace:hidden',
  menuToggle: 'max-[681px]:[[data-app-main]:has(.libraryCanvas)_>_&]:mt-4',
};

export function catalogClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
