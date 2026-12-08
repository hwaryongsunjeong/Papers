import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  reportsPage:
    '[&]:pt-0 [&]:pr-1 [&]:pb-0 [&]:pl-1 [&]:text-[#18181b] [&]:text-[length:var(--pb-font-13)] [&]:min-w-0 [&]:w-full max-[601px]:[&]:pr-0 max-[601px]:[&]:pl-0 [&_*]:[box-sizing:border-box] [&_button:focus-visible]:[outline:2px_solid_#7a1f2e] [&_button:focus-visible]:[outline-offset:3px] [&_a:focus-visible]:[outline:2px_solid_#7a1f2e] [&_a:focus-visible]:[outline-offset:3px] [&_select:focus-visible]:[outline:2px_solid_#7a1f2e] [&_select:focus-visible]:[outline-offset:3px] [&_[tabindex]:focus-visible]:[outline:2px_solid_#7a1f2e] [&_[tabindex]:focus-visible]:[outline-offset:3px] [&_a]:no-underline [&_a:hover:not(.reportButton)]:underline',
  reportBreadcrumb:
    '[&]:text-[#71717a] [&]:text-[length:var(--pb-font-12)] [&]:leading-[18px] [&]:mt-[-7px] [&]:mr-0 [&]:mb-[5px] [&]:ml-0 max-[601px]:[&]:mt-0 [&_a:hover]:underline',
  reportPageHeading:
    '[&]:flex [&]:items-center [&]:justify-between [&]:gap-5 [&]:mb-4 max-[851px]:[&]:[align-items:start] max-[851px]:[&]:gap-3 max-[851px]:[&]:flex-col min-[851px]:max-[1201px]:[&]:[align-items:start] [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-1 [&_h1]:ml-0 [&_h1]:text-[length:var(--pb-font-26)] [&_h1]:leading-[32px] [&_h1]:font-bold [&_h1]:[letter-spacing:-1px] max-[601px]:[&_h1]:text-[length:var(--pb-font-22)] max-[601px]:[&_h1]:leading-[29px] max-[601px]:[&_h1]:[letter-spacing:-0.7px] min-[601px]:max-[1201px]:[&_h1]:text-[length:var(--pb-font-24)] [&_p]:text-[#71717a] [&_p]:text-[length:var(--pb-font-12)] [&_p]:leading-[18px] [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 max-[601px]:[&_p]:text-[11px]',
  reportPageActions:
    "[&]:flex [&]:items-center [&]:gap-2 [&]:[flex:none] [&]:[align-self:flex-end] max-[601px]:[&]:gap-1.5 max-[601px]:[&]:flex-wrap max-[601px]:[&]:[justify-content:start] max-[601px]:[&]:self-start min-[601px]:max-[851px]:[&]:flex-wrap min-[601px]:max-[851px]:[&]:[justify-content:start] min-[601px]:max-[851px]:[&]:self-start min-[851px]:max-[1201px]:[&]:flex-wrap min-[851px]:max-[1201px]:[&]:[justify-content:end] [&_button]:min-h-10.5 [&_button]:pt-0 [&_button]:pr-[15px] [&_button]:pb-0 [&_button]:pl-[15px] [&_button]:rounded-[11px] [&_button]:text-[length:var(--pb-font-13)] [&_button]:font-semibold [&_button]:inline-flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-[7px] [&_button]:whitespace-nowrap [&_button]:h-10.5 max-[601px]:[&_button]:min-h-10 max-[601px]:[&_button]:pr-2.5 max-[601px]:[&_button]:pl-2.5 max-[601px]:[&_button]:text-[11px] [&_[data-variant='default']]:[background:#18181b] [&_[data-variant='default']]:text-white [&_[data-variant='default']:hover]:[background:#303034]",
  reportButton:
    '[&]:min-h-10.5 [&]:pt-0 [&]:pr-[15px] [&]:pb-0 [&]:pl-[15px] [&]:rounded-[11px] [&]:text-[length:var(--pb-font-13)] [&]:font-semibold [&]:inline-flex [&]:items-center [&]:justify-center [&]:gap-[7px] [&]:whitespace-nowrap [&]:[border:1px_solid_#e4e4e7] [&]:bg-white max-[601px]:[&]:min-h-10 max-[601px]:[&]:pr-2.5 max-[601px]:[&]:pl-2.5 max-[601px]:[&]:text-[11px] [&:hover]:[background:#f5f5f7]',
  reportCard:
    '[&]:[border:1px_solid_#e4e4e7] [&]:rounded-[13px] [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:min-w-0 max-[601px]:[&]:pt-3.5 max-[601px]:[&]:pr-3.5 max-[601px]:[&]:pb-3.5 max-[601px]:[&]:pl-3.5 [&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-0 [&_h2]:ml-0 [&_h2]:text-[length:var(--pb-font-12)] [&_h2]:leading-[18px] [&_h2]:font-semibold [&_h2]:text-[#52525b] [.reportReviewGrid_&]:min-h-43 [.reportReviewGrid_&]:pt-[13px] [.reportReviewGrid_&]:pr-4.5 [.reportReviewGrid_&]:pb-[13px] [.reportReviewGrid_&]:pl-4.5 max-[851px]:[.reportReviewGrid_&]:min-h-40',
  reportMetricGrid:
    '[&]:grid [&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&]:gap-4 [&]:mb-4 [&]:w-full [&]:min-w-0 max-[601px]:[&]:[grid-template-columns:1fr] max-[601px]:[&]:gap-2.5 min-[601px]:max-[851px]:[&]:gap-2.5 [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportMetric:
    '[&]:h-[109px] [&]:pt-[13px] [&]:pr-4.5 [&]:pb-[13px] [&]:pl-4.5 max-[601px]:[&]:h-26.5 max-[601px]:[&]:pt-3 max-[601px]:[&]:pr-3 max-[601px]:[&]:pb-3 max-[601px]:[&]:pl-3 max-[601px]:[&]:min-h-0 min-[601px]:max-[851px]:[&]:h-auto min-[601px]:max-[851px]:[&]:pt-3 min-[601px]:max-[851px]:[&]:pr-3 min-[601px]:max-[851px]:[&]:pb-3 min-[601px]:max-[851px]:[&]:pl-3 min-[601px]:max-[851px]:[&]:min-h-[115px] [&_>_div]:flex [&_>_div]:items-center [&_>_div]:justify-between [&_>_div]:gap-3 max-[601px]:[&_>_div]:gap-0.5 max-[601px]:[&_>_div]:[flex-direction:row] min-[601px]:max-[851px]:[&_>_div]:[align-items:start] min-[601px]:max-[851px]:[&_>_div]:gap-0.5 min-[601px]:max-[851px]:[&_>_div]:flex-col [&_strong]:text-[length:var(--pb-font-36)] [&_strong]:leading-[44px] [&_strong]:font-bold [&_strong]:[letter-spacing:-1px] max-[601px]:[&_strong]:text-[length:var(--pb-font-32)] min-[601px]:max-[851px]:[&_strong]:text-[length:var(--pb-font-29)] [&_strong_small]:ml-1 [&_strong_small]:text-[length:var(--pb-font-16)] [&_strong_small]:text-[#71717a] [&_strong_small]:font-medium [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:text-[11px] [&_p]:leading-[17px] [&_p]:text-[#71717a] max-[851px]:[&_p]:mt-[5px]',
  reportDelta:
    '[&]:pt-0.5 [&]:pr-[9px] [&]:pb-0.5 [&]:pl-[9px] [&]:rounded-[7px] [&]:text-[length:var(--pb-font-12)] [&]:whitespace-nowrap',
  bad: '[.reportDelta&]:text-[#b45309] [.reportDelta&]:[background:#fff3e7]',
  good: '[.reportDelta&]:text-[#3a7f53] [.reportDelta&]:[background:#e8f3ed]',
  negativeDelta:
    '[&]:text-[#c0600b] [.reportListTable_td:last-child_b&]:text-[#c0600b]',
  positiveDelta:
    '[&]:text-[#418f7b] [.reportListTable_td:last-child_b&]:text-[#418f7b]',
  reportChartGrid:
    '[&]:grid [&]:[grid-template-columns:2fr_1fr] [&]:gap-4 [&]:mb-4 [&]:w-full [&]:min-w-0 max-[851px]:[&]:[grid-template-columns:1fr] min-[851px]:[&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportTrend:
    '[&]:h-[337px] [&]:pt-[13px] max-[601px]:[&]:h-auto max-[601px]:[&]:min-h-[235px] min-[601px]:max-[851px]:[&]:h-auto min-[601px]:max-[851px]:[&]:min-h-75 [&_svg]:block [&_svg]:h-[273px] [&_svg]:w-[calc(100%_-_68px)] [&_svg]:[overflow:visible] [&_svg]:[margin-inline:34px] max-[601px]:[&_svg]:h-45 max-[601px]:[&_svg]:w-full max-[601px]:[&_svg]:min-h-0 max-[601px]:[&_svg]:[margin-inline:0] min-[601px]:max-[851px]:[&_svg]:h-auto min-[601px]:max-[851px]:[&_svg]:w-full min-[601px]:max-[851px]:[&_svg]:min-h-50 min-[601px]:max-[851px]:[&_svg]:[margin-inline:0] min-[851px]:max-[1201px]:[&_svg]:h-62.5 max-[601px]:[&_svg_text]:hidden min-[851px]:[.reportChartGrid_>_&]:[grid-column:span_2]',
  reportSentiment:
    '[&]:h-[337px] [&]:pt-[13px] max-[851px]:[&]:h-auto max-[851px]:[&]:min-h-75',
  reportChartHeading:
    '[&]:flex [&]:items-center [&]:justify-between [&]:gap-2.5 [&]:mb-[17px] max-[1201px]:[&]:gap-[5px] max-[1201px]:[&]:flex-wrap [.reportRising_&]:mb-1 [.reportRising_&_>_small]:text-[10px] [.reportRising_&_>_small]:text-[#a1a1aa] [.reportCompareChart_&]:mb-2.5 max-[601px]:[&_h2]:text-[11px]',
  reportLegend:
    '[&]:inline-flex [&]:items-center [&]:gap-1 [&]:text-[10px] [&]:text-[#71717a] [&]:whitespace-nowrap [&_i]:inline-block [&_i]:w-2 [&_i]:h-2 [&_i]:rounded-[2px] [&_i]:ml-1.5',
  positive: '[.reportLegend_&]:[background:#418f7b]',
  negative: '[.reportLegend_&]:[background:#e59170]',
  neutral: '[.reportLegend_&]:[background:#d4d4d8]',
  line: '[.reportLegend_&]:[background:#303034] [.reportLegend_&]:w-[13px] [.reportLegend_&]:h-[1px]',
  weeklyBar:
    '[&]:[outline:none] [&:hover_rect:not(.barHitArea)]:[filter:saturate(1.25)] [&:focus-visible_rect:not(.barHitArea)]:[filter:saturate(1.25)]',
  barHitArea:
    '[.weeklyBar:hover_&]:[fill:#18181b06] [.weeklyBar:focus-visible_&]:[fill:#18181b06]',
  sentimentRows: '[&]:grid [&]:gap-[7px]',
  sentimentRow:
    '[&]:grid [&]:[grid-template-columns:96px_minmax(0,_1fr)_50px] [&]:gap-2.5 [&]:items-center [&]:min-h-[33px] [&]:rounded-[6px] [&]:text-[length:var(--pb-font-12)] [&]:text-[#52525b] max-[601px]:[&]:[grid-template-columns:77px_minmax(0,_1fr)_42px] max-[601px]:[&]:gap-[7px] max-[601px]:[&]:text-[11px] min-[601px]:max-[1201px]:[&]:[grid-template-columns:75px_minmax(0,_1fr)_38px] min-[601px]:max-[1201px]:[&]:gap-[7px] min-[601px]:max-[1201px]:[&]:text-[11px] [&:hover]:[background:#f5f5f7] [&:focus-visible]:[background:#f5f5f7] [&_>_span:last-child]:[text-align:right]',
  sentimentTrack:
    '[&]:h-2.5 [&]:rounded-[6px] [&]:overflow-hidden [&]:flex [&_i]:h-full',
  chartNote:
    '[&]:mt-2.5 [&]:mr-0 [&]:mb-0 [&]:ml-0 [&]:text-[10px] [&]:text-[#a1a1aa]',
  reportReviewGrid:
    '[&]:grid [&]:[grid-template-columns:2fr_1fr] [&]:gap-4 [&]:w-full [&]:min-w-0 max-[851px]:[&]:[grid-template-columns:1fr] min-[851px]:[&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportReviewPair:
    '[&]:grid [&]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [&]:gap-4 [&]:w-full [&]:min-w-0 max-[851px]:[&]:[grid-template-columns:1fr] [&_p]:text-[length:var(--pb-font-14)] [&_p]:leading-[24px] [&_p]:mt-[7px] [&_p]:mr-0 [&_p]:mb-1 [&_p]:ml-0 [&_small]:text-[length:var(--pb-font-12)] [&_small]:text-[#a1a1aa] min-[851px]:[.reportReviewGrid_>_&]:[grid-column:span_2] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reviewPositive: '[.reportReviewPair_&]:[border-left:3px_solid_#418f7b]',
  reviewNegative: '[.reportReviewPair_&]:[border-left:3px_solid_#e59170]',
  reportReviewTags:
    '[&]:flex [&]:gap-1.5 [&]:mt-[5px] [&_span]:rounded-[5px] [&_span]:pt-0.5 [&_span]:pr-2 [&_span]:pb-0.5 [&_span]:pl-2 [&_span]:[background:#f5f5f7] [&_span]:text-[#52525b] [&_span]:text-[10px] [&_span]:font-semibold',
  reportRisingRow:
    '[&]:grid [&]:[grid-template-columns:84px_minmax(0,_1fr)_64px] [&]:items-center [&]:gap-3 [&]:min-h-10.5 [&]:text-[length:var(--pb-font-12)] [&]:text-[#52525b] max-[601px]:[&]:[grid-template-columns:66px_minmax(0,_1fr)_55px] max-[601px]:[&]:gap-2 max-[601px]:[&]:text-[11px] [&_i]:h-[5px] [&_i]:rounded-[3px] [&_i]:block [&_i]:mt-[3px] [&_i]:mr-0 [&_i]:mb-[3px] [&_i]:ml-0 [&_small]:text-[#c0600b] [&_small]:text-[11px] [&_small]:[text-align:right] [&_small]:whitespace-nowrap',
  reportListFilters:
    '[&]:flex [&]:items-center [&]:gap-2.5 [&]:mb-4 max-[1201px]:[&]:flex-wrap [.reportsPage_&]:flex-wrap',
  reportFilterTabs:
    "[&]:flex [&]:gap-2 [&]:mr-auto [&]:[background:none] [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:h-auto max-[601px]:[&]:gap-[5px] max-[601px]:[&]:w-full [&_button]:bg-white [&_button]:[border:1px_solid_#e4e4e7] [&_button]:rounded-[20px] [&_button]:pt-2 [&_button]:pr-[13px] [&_button]:pb-2 [&_button]:pl-[13px] [&_button]:text-[length:var(--pb-font-12)] [&_button]:whitespace-nowrap [&_button]:shadow-none max-[601px]:[&_button]:pt-[7px] max-[601px]:[&_button]:pr-[9px] max-[601px]:[&_button]:pb-[7px] max-[601px]:[&_button]:pl-[9px] max-[601px]:[&_button]:text-[10px] [&_button[aria-selected='true']]:text-white [&_button[aria-selected='true']]:[background:#18181b] [&_button[aria-selected='true']]:[border-color:#18181b] [&_span]:ml-[5px] [&_span]:text-[11px] [&_span]:[opacity:0.7] max-[601px]:[&_span]:ml-[3px] max-[601px]:[&_span]:text-[9px]",
  reportSearch:
    '[&]:[border:1px_solid_#e4e4e7] [&]:rounded-[10px] [&]:flex [&]:items-center [&]:h-10.5 [&]:pt-0 [&]:pr-3 [&]:pb-0 [&]:pl-3 [&]:gap-2 [&]:w-65 [&]:text-[#a1a1aa] max-[601px]:[&]:w-auto max-[601px]:[&]:ml-0 max-[601px]:[&]:[flex:1] min-[601px]:max-[1201px]:[&]:w-50 min-[601px]:max-[1201px]:[&]:ml-auto [&_input]:w-full [&_input]:min-w-0 [&_input]:[outline:none] [&_input]:[border:0] [&_input]:[background:none] [&_input]:text-[#18181b] [&_input]:text-[length:var(--pb-font-12)] [.reportListFilters_&]:flex [.reportListFilters_&]:items-center [.reportListFilters_&]:gap-2 [.reportListFilters_&]:min-w-45',
  reportSpaceFilter:
    '[&]:flex [&]:items-center [&]:relative max-[601px]:[&]:max-w-[135px] [&_select]:h-10.5 [&_select]:[appearance:none] [&_select]:[border:1px_solid_#e4e4e7] [&_select]:rounded-[10px] [&_select]:pt-0 [&_select]:pr-8.5 [&_select]:pb-0 [&_select]:pl-3 [&_select]:bg-white [&_select]:text-[length:var(--pb-font-12)] max-[601px]:[&_select]:text-[10px] max-[601px]:[&_select]:w-full [&_svg]:absolute [&_svg]:right-3 [&_svg]:pointer-events-none',
  reportTableScroll:
    '[&]:overflow-x-auto [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [.reportListPage_>_&]:[flex:1]',
  reportListTable:
    "[&]:w-full [&]:min-w-240 [&]:[table-layout:fixed] [&]:border-collapse [&]:text-[length:var(--pb-font-13)] [&_th]:text-left [&_th]:text-[#71717a] [&_th]:font-medium [&_th]:h-10.5 [&_th]:[background:#fafafa] [&_td]:h-[59px] [&_td]:[border-top:1px_solid_#e4e4e7] [&_td]:text-[#71717a] [&_td]:pr-2.5 [&_td]:[padding-block:0] [&_tr]:cursor-pointer [&_tbody_tr:hover]:[background:#f5f5f7] [&_td:nth-child(2)]:font-normal [&_td:nth-child(2)]:text-[#27272a] [&_td:nth-child(2)_a]:flex [&_td:nth-child(2)_a]:items-center [&_td:nth-child(2)_a]:min-h-14.5 [&_td:first-child]:pt-0 [&_td:first-child]:pr-0 [&_td:first-child]:pb-0 [&_td:first-child]:pl-0 [&_td:first-child]:text-center [&_td:last-child_b]:text-[#18181b] [&_td:last-child_b]:mr-[3px] [&_td:last-child_b]:font-medium [&_td:last-child_b]:text-[length:var(--pb-font-12)] [&_td:last-child_small]:text-[10px] [&_tr[data-unread='true']]:[background:#fafafa] [&_tr[data-unread='true']_td:nth-child(2)]:font-semibold [.reportsPage_&_tbody_tr]:[transition:box-shadow_160ms,_background_160ms] [.reportsPage_&_tbody_tr:hover]:[background:#faf7f8] [.reportsPage_&_tbody_tr:hover]:[box-shadow:inset_3px_0_#7a1f2e] [.reportsPage_&]:min-w-155",
  reportDotCol: '[&]:w-13',
  reportTypeCol: '[&]:w-30.5',
  reportSpaceCol: '[&]:w-40.5',
  reportAuthorCol: '[&]:w-35.5',
  reportDateCol: '[&]:w-[163px]',
  reportMetricCol: '[&]:w-37',
  reportUnread:
    '[&]:inline-block [&]:w-1.5 [&]:h-1.5 [&]:rounded-[50%] [&]:[background:#2563eb]',
  reportType:
    '[&]:rounded-[6px] [&]:pt-[3px] [&]:pr-2 [&]:pb-[3px] [&]:pl-2 [&]:text-[10px] [&]:block',
  reaction: '[.reportType&]:[background:#eef1fc] [.reportType&]:text-[#4756a5]',
  confirmed:
    '[.reportType&]:text-[#6b7280] [.reportType&]:[background:#f3f4f6]',
  reportSpacePill:
    '[&]:inline-block [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:[background:none] [&]:text-[#52525b] [&]:rounded-[5px] [&]:text-[length:var(--pb-font-12)]',
  reportListNote:
    '[&]:text-[#a1a1aa] [&]:mt-[13px] [&]:mr-0 [&]:mb-[13px] [&]:ml-0 [&]:text-[11px] [&]:text-center',
  reportWeekBar:
    '[&]:flex [&]:[align-items:end] [&]:gap-4 [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:[background:#fafafa] [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [&]:mb-4 [&]:[padding-block:12px] max-[601px]:[&]:gap-2 max-[601px]:[&]:pt-3 max-[601px]:[&]:pr-3 max-[601px]:[&]:pb-3 max-[601px]:[&]:pl-3 [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-3 [&_p]:ml-auto [&_p]:text-[#a1a1aa] [&_p]:text-[11px] max-[1201px]:[&_p]:hidden',
  reportWeekSelect:
    '[&]:grid [&]:gap-1.5 [&]:text-[11px] [&]:text-[#71717a] max-[851px]:[&]:[flex:1] max-[851px]:[&]:min-w-0 [&_>_div]:relative [&_select]:[border:1px_solid_#e4e4e7] [&_select]:rounded-[9px] [&_select]:h-10.5 [&_select]:w-60 [&_select]:[appearance:none] [&_select]:bg-white [&_select]:pt-0 [&_select]:pr-9 [&_select]:pb-0 [&_select]:pl-3 [&_select]:text-[#18181b] [&_select]:text-[length:var(--pb-font-13)] [&_select]:font-semibold max-[601px]:[&_select]:w-full max-[601px]:[&_select]:pr-[25px] max-[601px]:[&_select]:pl-2 max-[601px]:[&_select]:text-[11px] min-[601px]:max-[851px]:[&_select]:w-full [&_svg]:absolute [&_svg]:right-3 [&_svg]:top-3.5 [&_svg]:pointer-events-none max-[601px]:[&_svg]:right-1.5',
  reportVersus: '[&]:text-[#a1a1aa] [&]:pb-[13px] [&]:text-[11px]',
  reportComparison:
    '[&]:grid [&]:[grid-template-columns:380px_minmax(0,_1fr)] [&]:[align-items:start] [&]:gap-4 max-[851px]:[&]:[grid-template-columns:1fr] min-[851px]:max-[1201px]:[&]:[grid-template-columns:330px_minmax(0,_1fr)]',
  reportCompareMetrics:
    '[&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 max-[601px]:[&]:overflow-x-auto [&_table]:border-collapse [&_table]:w-full [&_table]:mt-2.5 [&_table]:text-[11px] max-[601px]:[&_table]:text-[10px] max-[601px]:[&_table]:min-w-0 max-[601px]:[&_table]:[table-layout:fixed] [&_th]:text-left [&_th]:font-normal [&_th]:text-[#71717a] [&_thead]:text-[#a1a1aa] [&_thead]:text-[10px] [&_tr]:h-[43px] [&_tr]:[border-bottom:1px_solid_#f0f0f2] [&_tbody_tr:last-child]:[border:0] [&_td]:[text-align:right] [&_td]:whitespace-nowrap max-[601px]:[&_td]:whitespace-normal max-[601px]:[&_td]:[overflow-wrap:anywhere] [&_td:last-child]:text-[10px] max-[601px]:[&_td:last-child]:text-[9px] [&_td_svg]:[display:inline] [&_td_svg]:[vertical-align:middle] [&_tbody_tr:hover]:[background:#f5f5f7] max-[601px]:[&_th:first-child]:w-[30%]',
  reportComparisonRow:
    '[&:hover]:[background:#f5f5f7] [&]:grid [&]:[grid-template-columns:96px_minmax(0,_1fr)_64px] [&]:items-center [&]:gap-4 [&]:min-h-[49px] [&]:text-[length:var(--pb-font-12)] [&]:text-[#52525b] [&]:rounded-[5px] max-[601px]:[&]:[grid-template-columns:78px_minmax(0,_1fr)_52px] max-[601px]:[&]:gap-2 max-[601px]:[&]:text-[11px] [&_>_div_>_div]:flex [&_>_div_>_div]:items-center [&_>_div_>_div]:h-4.5 [&_>_div_>_div]:gap-2 [&_i]:inline-block [&_i]:h-2 [&_i]:rounded-[3px] [&_small]:text-[10px] [&_b]:text-[11px] [&_b]:font-medium [&_b]:[text-align:right] [&_b]:flex [&_b]:items-center [&_b]:[justify-content:end] [&_b]:gap-[3px]',
  reportCompareChart: '[&]:min-h-95.5',
  reportComparisonSummary:
    '[&]:grid [&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&]:mt-4 [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [&]:[background:#fafafa] [&]:gap-4 max-[601px]:[&]:[grid-template-columns:1fr] [&_div]:grid [&_div]:gap-1.5 [&_span]:text-[#71717a] [&_span]:text-[11px] [&_b]:text-[length:var(--pb-font-13)] [&_b]:font-semibold',
  reportExportDialog:
    '[&]:pt-6! [&]:pr-0! [&]:pb-0! [&]:pl-0! [&]:gap-0! [&]:overflow-auto max-[601px]:[&]:max-h-[90dvh] [&_>_h2]:mt-0 [&_>_h2]:mr-7 [&_>_h2]:mb-0 [&_>_h2]:ml-7 [&_>_h2]:text-[length:var(--pb-font-20)] [&_>_h2]:leading-[24px] max-[601px]:[&_>_h2]:mr-5 max-[601px]:[&_>_h2]:ml-5 max-[601px]:[&_>_h2]:text-[length:var(--pb-font-18)] [&_>_[data-workspace]]:text-[13px] [&_>_button]:right-[27px] [&_>_button]:top-[25px] [&_>_button]:w-9 [&_>_button]:h-9 [&_>_button]:grid [&_>_button]:place-items-center [&_>_button]:rounded-[12px] [&_>_button]:[background:#f5f5f7] [&_>_button]:[opacity:1]',
  reportExportSubtitle:
    '[&]:text-[#71717a] [&]:text-[length:var(--pb-font-12)] [&]:mt-1 [&]:mr-7 [&]:mb-[13px] [&]:ml-7 [&]:leading-[18px] max-[601px]:[&]:text-[10px] max-[601px]:[&]:mr-5 max-[601px]:[&]:ml-5',
  reportExportGrid:
    '[&]:grid [&]:[grid-template-columns:minmax(0,_570px)_minmax(0,_290px)] [&]:[border-top:1px_solid_#e4e4e7] max-[601px]:[&]:[grid-template-columns:1fr] min-[601px]:max-[851px]:[&]:[grid-template-columns:minmax(0,_1.5fr)_minmax(0,_1fr)]',
  reportExportOptions:
    '[&]:pt-6 [&]:pr-7 [&]:pb-6 [&]:pl-7 [&]:[padding-block:18px] max-[601px]:[&]:pt-4 max-[601px]:[&]:pr-5 max-[601px]:[&]:pb-4 max-[601px]:[&]:pl-5 min-[601px]:max-[851px]:[&]:pt-5 min-[601px]:max-[851px]:[&]:pr-5 min-[601px]:max-[851px]:[&]:pb-5 min-[601px]:max-[851px]:[&]:pl-5 [&_h3]:text-[length:var(--pb-font-13)] [&_h3]:font-semibold [&_h3]:mt-0 [&_h3]:mr-0 [&_h3]:mb-1.5 [&_h3]:ml-0',
  reportExportOption:
    "[&]:flex [&]:items-center [&]:min-h-11 [&]:gap-2.5 [&]:text-[length:var(--pb-font-12)] [&]:[border-bottom:1px_solid_#f0f0f2] [&]:font-semibold max-[851px]:[&]:text-[11px] [&_input]:w-4 [&_input]:h-4 [&_input]:[accent-color:#18181b] [&_input]:[flex:none] [&:has(small)]:min-h-15.5 [&_small]:block [&_small]:font-normal [&_small]:text-[#a1a1aa] [&_small]:text-[11px] [&_small]:mt-[3px] [&_[data-slot='checkbox']]:w-4.5 [&_[data-slot='checkbox']]:h-4.5 [&_[data-slot='checkbox']]:rounded-[6px] [&_[data-state='checked']]:[background:#18181b] [&_[data-state='checked']]:[border-color:#18181b] [&_button[data-slot='checkbox']]:w-4.5 [&_button[data-slot='checkbox']]:min-w-4.5 [&_button[data-slot='checkbox']]:max-w-4.5 [&_button[data-slot='checkbox']]:h-4.5 [&_button[data-slot='checkbox']]:min-h-4.5 [&_button[data-slot='checkbox']]:max-h-4.5 [&_button[data-slot='checkbox']]:pt-0 [&_button[data-slot='checkbox']]:pr-0 [&_button[data-slot='checkbox']]:pb-0 [&_button[data-slot='checkbox']]:pl-0",
  reportExportHint:
    '[&]:text-[#a1a1aa] [&]:text-[11px] [&]:mt-[7px] [&]:mr-0 [&]:mb-6 [&]:ml-0 max-[601px]:[&]:mb-4',
  reportOrientation:
    '[&]:[border:0] [&]:pt-0 [&]:pr-0 [&]:pb-0 [&]:pl-0 [&]:mt-4.5 [&]:mr-0 [&]:mb-5 [&]:ml-0 [&_legend]:text-[length:var(--pb-font-12)] [&_legend]:font-semibold [&_legend]:mb-2.5 [&_>_div]:flex [&_>_div]:gap-0 [&_>_div]:pt-1 [&_>_div]:pr-1 [&_>_div]:pb-1 [&_>_div]:pl-1 [&_>_div]:[background:#f5f5f7] [&_>_div]:rounded-[12px] [&_label]:[flex:1] [&_label]:relative [&_input]:absolute [&_input]:[opacity:0] [&_span]:grid [&_span]:place-items-center [&_span]:h-10 [&_span]:[border:0] [&_span]:rounded-[9px] [&_span]:text-[length:var(--pb-font-12)] [&_span]:cursor-pointer [&_span]:text-[#71717a] [&_input:checked_+_span]:[border:0] [&_input:checked_+_span]:bg-white [&_input:checked_+_span]:font-semibold [&_input:checked_+_span]:[box-shadow:0_1px_3px_#18181b1a] [&_input:checked_+_span]:text-[#18181b] [&_input:focus-visible_+_span]:[outline:2px_solid_#7a1f2e] [&_input:focus-visible_+_span]:[outline-offset:2px]',
  reportFilename:
    '[&]:grid [&]:gap-2.5 [&]:text-[length:var(--pb-font-12)] [&]:font-semibold [&_input]:[border:1px_solid_#e4e4e7] [&_input]:rounded-[10px] [&_input]:h-11 [&_input]:pt-0 [&_input]:pr-3 [&_input]:pb-0 [&_input]:pl-3 [&_input]:text-[length:var(--pb-font-12)] [&_input]:font-normal [&_input]:min-w-0',
  reportPreview:
    '[&]:[background:#f5f5f7] [&]:[border-left:1px_solid_#e4e4e7] [&]:pt-6 [&]:pr-7 [&]:pb-6 [&]:pl-7 [&]:flex [&]:flex-col [&]:items-center [&]:justify-center [&]:gap-4.5 max-[601px]:[&]:pt-5 max-[601px]:[&]:pr-5 max-[601px]:[&]:pb-5 max-[601px]:[&]:pl-5 max-[601px]:[&]:hidden min-[601px]:max-[851px]:[&]:pt-5 min-[601px]:max-[851px]:[&]:pr-5 min-[601px]:max-[851px]:[&]:pb-5 min-[601px]:max-[851px]:[&]:pl-5 [&_>_span]:self-start [&_>_span]:text-[length:var(--pb-font-12)] [&_>_span]:text-[#71717a] [&_>_small]:text-[10px] [&_>_small]:text-[#a1a1aa] [&_>_small]:text-center',
  reportPaper:
    '[&]:w-full [&]:[aspect-ratio:0.767] [&]:bg-white [&]:[border:1px_solid_#e4e4e7] [&]:[box-shadow:0_5px_15px_#18181b08] [&]:rounded-[5px] [&]:pt-4 [&]:pr-4 [&]:pb-4 [&]:pl-4 [&]:overflow-hidden [&_>_b]:text-[10px] [&_>_small]:text-[7px] [&_>_small]:block [&_>_small]:text-[#a1a1aa] [&_>_small]:mt-1',
  landscape: '[.reportPaper&]:[aspect-ratio:1.414]',
  previewMetrics:
    '[&]:flex [&]:justify-between [&]:gap-1.5 [&]:mt-[13px] [&]:mr-0 [&]:mb-[9px] [&]:ml-0 [&_b]:text-[length:var(--pb-font-15)] [&_small]:text-[7px] [&_small]:text-[#71717a] [&_small]:ml-0.5 [&_i]:w-[33.33%] [&_i]:h-9 [&_i]:[border:1px_solid_#e4e4e7] [&_i]:rounded-[3px]',
  previewBars:
    '[&]:h-19.5 [&]:flex [&]:gap-[5px] [&]:[align-items:end] [&]:[border-bottom:1px_solid_#e4e4e7] [&]:pt-1.5 [&]:pr-1.5 [&]:pb-1.5 [&]:pl-1.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[3px] [&_i]:w-7.5 [&_i]:[background:#418f7b] [&_i]:[border-top:8px_solid_#efc3b0] [&_i]:[flex:1] [&_i]:[border:0]',
  previewSection:
    '[&]:mt-2 [&]:h-6.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[3px] [&_span]:text-[7px] [&_span]:text-[#71717a] [&_i]:block [&_i]:h-1 [&_i]:[background:#e4e4e7] [&_i]:mt-[5px] [&_i]:w-[90%] [&_i:last-child]:w-[65%] [&:only-of-type]:h-12.5',
  reportExportFooter:
    "[&]:[border-top:1px_solid_#e4e4e7] [&]:pt-4.5 [&]:pr-7 [&]:pb-4.5 [&]:pl-7 [&]:flex [&]:items-center [&]:gap-2 [&]:[padding-block:17px] max-[601px]:[&]:pt-4 max-[601px]:[&]:pr-5 max-[601px]:[&]:pb-4 max-[601px]:[&]:pl-5 max-[601px]:[&]:flex-wrap [&_>_div]:[flex:1] [&_>_div]:text-[#b45309] [&_>_div]:text-[11px] max-[601px]:[&_>_div]:[flex-basis:100%] [&_button]:min-h-9.5 [&_button]:rounded-[9px] [&_button]:text-[length:var(--pb-font-12)] [&_button]:h-9.5 max-[601px]:[&_button:first-of-type]:ml-auto [&_[data-variant='default']]:[background:#18181b] [&_[data-variant='default']]:text-white [&_[data-variant='default']:hover]:[background:#303034]",
  reportFilterRoot: '[&]:mr-auto max-[601px]:[&]:w-full',
  previewTitle:
    '[&]:block [&]:h-[9px] [&]:w-[60%] [&]:[background:#27272a] [&]:rounded-[2px]',
  previewSubtitle:
    '[&]:block [&]:h-[5px] [&]:w-[42%] [&]:[background:#d4d4d8] [&]:rounded-[2px] [&]:mt-[9px]',
  reportMobileDates:
    '[&]:hidden max-[601px]:[&]:grid max-[601px]:[&]:[grid-template-columns:repeat(8,_minmax(0,_1fr))] max-[601px]:[&]:text-center max-[601px]:[&]:text-[#a1a1aa] max-[601px]:[&]:text-[9px] max-[601px]:[&]:mt-[-12px] max-[601px]:[&_span:last-child]:text-[#18181b] max-[601px]:[&_span:last-child]:font-semibold',
  reportListPage:
    "[.reportsPage&]:flex [.reportsPage&]:flex-col [.reportsPage&]:min-h-[calc(100dvh_-_104px)] [&_>_nav[aria-label='페이지_탐색']]:mt-auto [&_>_nav[aria-label='페이지_탐색']]:pt-6 [&_>_[data-slot='pagination']]:mt-auto [&_>_[data-slot='pagination']]:pt-6",
  'ml-auto':
    '[.reportListFilters_>_&]:ml-auto [.reportListFilters_>_&]:flex-wrap [.reportListFilters_>_&]:justify-end',
};

export function reportsClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
