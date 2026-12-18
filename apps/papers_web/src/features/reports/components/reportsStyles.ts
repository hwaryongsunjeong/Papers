import { utilityOnly } from '@/lib/styles/recipe-markers';
import { resolveStyles } from '@/lib/styles/resolve-styles';
// Static Tailwind utilities for the domain’s component and state markers.
const styles: Record<string, string> = {
  reportsPage:
    '[&]:pt-0 [&]:pr-1 [&]:pb-0 [&]:pl-1 [&]:text-[#18181b] [&]:text-sm [&]:min-w-0 [&]:w-full @max-[601px]/workspace:[&]:pr-0 @max-[601px]/workspace:[&]:pl-0 [&_*]:[box-sizing:border-box] [&_button:focus-visible]:[outline:2px_solid_#7a1f2e] [&_button:focus-visible]:[outline-offset:3px] [&_a:focus-visible]:[outline:2px_solid_#7a1f2e] [&_a:focus-visible]:[outline-offset:3px] [&_select:focus-visible]:[outline:2px_solid_#7a1f2e] [&_select:focus-visible]:[outline-offset:3px] [&_[tabindex]:focus-visible]:[outline:2px_solid_#7a1f2e] [&_[tabindex]:focus-visible]:[outline-offset:3px] [&_a]:no-underline [&_a:hover:not(.reportButton)]:underline',
  reportBreadcrumb:
    '[&]:text-[#71717a] [&]:text-xs [&]:leading-[18px] [&]:mt-[-7px] [&]:mr-0 [&]:mb-[5px] [&]:ml-0 @max-[601px]/workspace:[&]:mt-0 [&_a:hover]:underline',
  reportPageHeading:
    '[&]:flex [&]:items-center [&]:justify-between [&]:gap-5 [&]:mb-4 @max-[851px]/workspace:[&]:[align-items:start] @max-[851px]/workspace:[&]:gap-3 @max-[851px]/workspace:[&]:flex-col @min-[851px]/workspace:@max-[1201px]/workspace:[&]:[align-items:start] [&_h1]:mt-0 [&_h1]:mr-0 [&_h1]:mb-1 [&_h1]:ml-0 [&_h1]:text-3xl [&_h1]:leading-[32px] [&_h1]:font-bold [&_h1]:[letter-spacing:-1px] @max-[601px]/workspace:[&_h1]:text-2xl @max-[601px]/workspace:[&_h1]:leading-[29px] @max-[601px]/workspace:[&_h1]:[letter-spacing:-0.7px] @min-[601px]/workspace:@max-[1201px]/workspace:[&_h1]:text-2xl [&_p]:text-[#71717a] [&_p]:text-xs [&_p]:leading-[18px] [&_p]:mt-1.5 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 @max-[601px]/workspace:[&_p]:text-xs',
  reportPageActions:
    "[&]:flex [&]:items-center [&]:gap-2 [&]:[flex:none] [&]:[align-self:flex-end] @max-[601px]/workspace:[&]:gap-1.5 @max-[601px]/workspace:[&]:flex-wrap @max-[601px]/workspace:[&]:[justify-content:start] @max-[601px]/workspace:[&]:self-start @min-[601px]/workspace:@max-[851px]/workspace:[&]:flex-wrap @min-[601px]/workspace:@max-[851px]/workspace:[&]:[justify-content:start] @min-[601px]/workspace:@max-[851px]/workspace:[&]:self-start @min-[851px]/workspace:@max-[1201px]/workspace:[&]:flex-wrap @min-[851px]/workspace:@max-[1201px]/workspace:[&]:[justify-content:end] [&_button]:min-h-10.5 [&_button]:pt-0 [&_button]:pr-[15px] [&_button]:pb-0 [&_button]:pl-[15px] [&_button]:rounded-[11px] [&_button]:text-sm [&_button]:font-semibold [&_button]:inline-flex [&_button]:items-center [&_button]:justify-center [&_button]:gap-[7px] [&_button]:whitespace-nowrap [&_button]:h-10.5 @max-[601px]/workspace:[&_button]:min-h-10 @max-[601px]/workspace:[&_button]:pr-2.5 @max-[601px]/workspace:[&_button]:pl-2.5 @max-[601px]/workspace:[&_button]:text-xs [&_[data-variant='default']]:[background:#18181b] [&_[data-variant='default']]:text-white [&_[data-variant='default']:hover]:[background:#303034]",
  reportButton:
    '[&]:min-h-10.5 [&]:pt-0 [&]:pr-[15px] [&]:pb-0 [&]:pl-[15px] [&]:rounded-[11px] [&]:text-sm [&]:font-semibold [&]:inline-flex [&]:items-center [&]:justify-center [&]:gap-[7px] [&]:whitespace-nowrap [&]:[border:1px_solid_#e4e4e7] [&]:bg-white @max-[601px]/workspace:[&]:min-h-10 @max-[601px]/workspace:[&]:pr-2.5 @max-[601px]/workspace:[&]:pl-2.5 @max-[601px]/workspace:[&]:text-xs [&:hover]:[background:#f5f5f7]',
  reportCard:
    '[&]:[border:1px_solid_#e4e4e7] [&]:rounded-[13px] [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:min-w-0 @max-[601px]/workspace:[&]:p-3.5 [&_h2]:mt-0 [&_h2]:mr-0 [&_h2]:mb-0 [&_h2]:ml-0 [&_h2]:text-xs [&_h2]:leading-[18px] [&_h2]:font-semibold [&_h2]:text-[#52525b] [.reportReviewGrid_&]:min-h-43 [.reportReviewGrid_&]:pt-[13px] [.reportReviewGrid_&]:pr-4.5 [.reportReviewGrid_&]:pb-[13px] [.reportReviewGrid_&]:pl-4.5 @max-[851px]/workspace:[.reportReviewGrid_&]:min-h-40',
  reportMetricGrid:
    '[&]:grid [&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&]:gap-4 [&]:mb-4 [&]:w-full [&]:min-w-0 @max-[601px]/workspace:[&]:[grid-template-columns:1fr] @max-[601px]/workspace:[&]:gap-2.5 @min-[601px]/workspace:@max-[851px]/workspace:[&]:gap-2.5 [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportMetric:
    '[&]:min-h-[109px] [&>div]:my-1 [&]:pt-[13px] [&]:pr-4.5 [&]:pb-[13px] [&]:pl-4.5 @max-[601px]/workspace:[&]:h-auto @max-[601px]/workspace:[&]:p-3 @max-[601px]/workspace:[&]:min-h-0 @min-[601px]/workspace:@max-[851px]/workspace:[&]:h-auto @min-[601px]/workspace:@max-[851px]/workspace:[&]:p-3 @min-[601px]/workspace:@max-[851px]/workspace:[&]:min-h-[115px] [&_>_div]:flex [&_>_div]:items-center [&_>_div]:justify-between [&_>_div]:gap-3 @max-[601px]/workspace:[&_>_div]:gap-1 @max-[601px]/workspace:[&_>_div]:[flex-direction:row] @min-[601px]/workspace:@max-[851px]/workspace:[&_>_div]:[align-items:start] @min-[601px]/workspace:@max-[851px]/workspace:[&_>_div]:gap-1 @min-[601px]/workspace:@max-[851px]/workspace:[&_>_div]:flex-col [&_strong]:text-4xl [&_strong]:leading-[44px] [&_strong]:font-bold [&_strong]:[letter-spacing:-1px] @max-[601px]/workspace:[&_strong]:text-4xl @min-[601px]/workspace:@max-[851px]/workspace:[&_strong]:text-3xl [&_strong_small]:ml-1 [&_strong_small]:text-lg [&_strong_small]:text-[#71717a] [&_strong_small]:font-medium [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-0 [&_p]:ml-0 [&_p]:text-xs [&_p]:leading-[17px] [&_p]:text-[#71717a] @max-[851px]/workspace:[&_p]:mt-[5px]',
  reportDelta:
    '[&]:pt-0.5 [&]:pr-[9px] [&]:pb-0.5 [&]:pl-[9px] [&]:rounded-[7px] [&]:text-xs [&]:whitespace-nowrap',
  bad: '[.reportDelta&]:text-[#b45309] [.reportDelta&]:[background:#fff3e7]',
  good: '[.reportDelta&]:text-[#3a7f53] [.reportDelta&]:[background:#e8f3ed]',
  negativeDelta:
    '[&]:text-[#c0600b] [.reportListTable_td:last-child_b&]:text-[#c0600b]',
  positiveDelta:
    '[&]:text-[#418f7b] [.reportListTable_td:last-child_b&]:text-[#418f7b]',
  reportChartGrid:
    '[&]:grid [&]:[grid-template-columns:2fr_1fr] [&]:gap-4 [&]:mb-4 [&]:w-full [&]:min-w-0 @max-[851px]/workspace:[&]:[grid-template-columns:1fr] @min-[851px]/workspace:[&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportTrend:
    '[&]:h-[337px] [&]:pt-[13px] @max-[601px]/workspace:[&]:h-auto @max-[601px]/workspace:[&]:min-h-[235px] @min-[601px]/workspace:@max-[851px]/workspace:[&]:h-auto @min-[601px]/workspace:@max-[851px]/workspace:[&]:min-h-75 [&_svg]:block [&_svg]:h-[273px] [&_svg]:w-[calc(100%_-_68px)] [&_svg]:[overflow:visible] [&_svg]:[margin-inline:34px] @max-[601px]/workspace:[&_svg]:h-45 @max-[601px]/workspace:[&_svg]:w-full @max-[601px]/workspace:[&_svg]:min-h-0 @max-[601px]/workspace:[&_svg]:[margin-inline:0] @min-[601px]/workspace:@max-[851px]/workspace:[&_svg]:h-auto @min-[601px]/workspace:@max-[851px]/workspace:[&_svg]:w-full @min-[601px]/workspace:@max-[851px]/workspace:[&_svg]:min-h-50 @min-[601px]/workspace:@max-[851px]/workspace:[&_svg]:[margin-inline:0] @min-[851px]/workspace:@max-[1201px]/workspace:[&_svg]:h-62.5 @max-[601px]/workspace:[&_svg_text]:hidden @min-[851px]/workspace:[.reportChartGrid_>_&]:[grid-column:span_2]',
  reportSentiment:
    '[&]:h-[337px] [&]:pt-[13px] @max-[851px]/workspace:[&]:h-auto @max-[851px]/workspace:[&]:min-h-75',
  reportChartHeading:
    '[&]:flex [&]:items-center [&]:justify-between [&]:gap-2.5 [&]:mb-[17px] @max-[1201px]/workspace:[&]:gap-[5px] @max-[1201px]/workspace:[&]:flex-wrap [.reportRising_&]:mb-1 [.reportRising_&_>_small]:text-xs [.reportRising_&_>_small]:text-[#a1a1aa] [.reportCompareChart_&]:mb-2.5 @max-[601px]/workspace:[&_h2]:text-xs',
  reportLegend:
    '[&]:inline-flex [&]:items-center [&]:gap-1 [&]:text-xs [&]:text-[#71717a] [&]:whitespace-nowrap [&_i]:inline-block [&_i]:w-2 [&_i]:h-2 [&_i]:rounded-[2px] [&_i]:ml-1.5',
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
    '[&]:grid [&]:[grid-template-columns:96px_minmax(0,_1fr)_50px] [&]:gap-2.5 [&]:items-center [&]:min-h-[33px] [&]:rounded-[6px] [&]:text-xs [&]:text-[#52525b] @max-[601px]/workspace:[&]:[grid-template-columns:77px_minmax(0,_1fr)_42px] @max-[601px]/workspace:[&]:gap-[7px] @max-[601px]/workspace:[&]:text-xs @min-[601px]/workspace:@max-[1201px]/workspace:[&]:[grid-template-columns:75px_minmax(0,_1fr)_38px] @min-[601px]/workspace:@max-[1201px]/workspace:[&]:gap-[7px] @min-[601px]/workspace:@max-[1201px]/workspace:[&]:text-xs [&:hover]:[background:#f5f5f7] [&:focus-visible]:[background:#f5f5f7] [&_>_span:last-child]:[text-align:right]',
  sentimentTrack:
    '[&]:h-2.5 [&]:rounded-[6px] [&]:overflow-hidden [&]:flex [&_i]:h-full',
  chartNote:
    '[&]:mt-2.5 [&]:mr-0 [&]:mb-0 [&]:ml-0 [&]:text-xs [&]:text-[#a1a1aa]',
  reportReviewGrid:
    '[&]:grid [&]:[grid-template-columns:2fr_1fr] [&]:gap-4 [&]:w-full [&]:min-w-0 @max-[851px]/workspace:[&]:[grid-template-columns:1fr] @min-[851px]/workspace:[&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reportReviewPair:
    '[&]:grid [&]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [&]:gap-4 [&]:w-full [&]:min-w-0 @max-[851px]/workspace:[&]:[grid-template-columns:1fr] [&_p]:text-base [&_p]:leading-[24px] [&_p]:mt-[7px] [&_p]:mr-0 [&_p]:mb-1 [&_p]:ml-0 [&_small]:text-xs [&_small]:text-[#a1a1aa] @min-[851px]/workspace:[.reportReviewGrid_>_&]:[grid-column:span_2] [&_>_*]:min-w-0 [&_>_*]:w-full',
  reviewPositive: '[.reportReviewPair_&]:[border-left:3px_solid_#418f7b]',
  reviewNegative: '[.reportReviewPair_&]:[border-left:3px_solid_#e59170]',
  reportReviewTags:
    '[&]:flex [&]:gap-1.5 [&]:mt-[5px] [&_span]:rounded-[5px] [&_span]:pt-0.5 [&_span]:pr-2 [&_span]:pb-0.5 [&_span]:pl-2 [&_span]:[background:#f5f5f7] [&_span]:text-[#52525b] [&_span]:text-xs [&_span]:font-semibold',
  reportRisingRow:
    '[&]:grid [&]:[grid-template-columns:84px_minmax(0,_1fr)_64px] [&]:items-center [&]:gap-3 [&]:min-h-10.5 [&]:text-xs [&]:text-[#52525b] @max-[601px]/workspace:[&]:[grid-template-columns:66px_minmax(0,_1fr)_55px] @max-[601px]/workspace:[&]:gap-2 @max-[601px]/workspace:[&]:text-xs [&_i]:h-[5px] [&_i]:rounded-[3px] [&_i]:block [&_i]:mt-[3px] [&_i]:mr-0 [&_i]:mb-[3px] [&_i]:ml-0 [&_small]:text-[#c0600b] [&_small]:text-xs [&_small]:[text-align:right] [&_small]:whitespace-nowrap',
  reportListFilters:
    '[&]:flex [&]:items-center [&]:gap-2.5 [&]:mb-4 @max-[1201px]/workspace:[&]:flex-wrap [.reportsPage_&]:flex-wrap',
  reportFilterTabs:
    "[&]:flex [&]:gap-2 [&]:mr-auto [&]:[background:none] [&]:p-0 [&]:h-auto @max-[601px]/workspace:[&]:gap-[5px] @max-[601px]/workspace:[&]:w-full [&_button]:bg-white [&_button]:[border:1px_solid_#e4e4e7] [&_button]:rounded-[20px] [&_button]:pt-2 [&_button]:pr-[13px] [&_button]:pb-2 [&_button]:pl-[13px] [&_button]:text-xs [&_button]:whitespace-nowrap [&_button]:shadow-none @max-[601px]/workspace:[&_button]:pt-[7px] @max-[601px]/workspace:[&_button]:pr-[9px] @max-[601px]/workspace:[&_button]:pb-[7px] @max-[601px]/workspace:[&_button]:pl-[9px] @max-[601px]/workspace:[&_button]:text-xs [&_button[aria-selected='true']]:text-white [&_button[aria-selected='true']]:[background:#18181b] [&_button[aria-selected='true']]:[border-color:#18181b] [&_span]:ml-[5px] [&_span]:text-xs [&_span]:[opacity:0.7] @max-[601px]/workspace:[&_span]:ml-[3px] @max-[601px]/workspace:[&_span]:text-xs",
  reportSearch:
    '[&]:[border:1px_solid_#e4e4e7] [&]:rounded-[10px] [&]:flex [&]:items-center [&]:h-10.5 [&]:pt-0 [&]:pr-3 [&]:pb-0 [&]:pl-3 [&]:gap-2 [&]:w-65 [&]:text-[#a1a1aa] @max-[601px]/workspace:[&]:w-auto @max-[601px]/workspace:[&]:ml-0 @max-[601px]/workspace:[&]:[flex:1] @min-[601px]/workspace:@max-[1201px]/workspace:[&]:w-50 @min-[601px]/workspace:@max-[1201px]/workspace:[&]:ml-auto [&_input]:w-full [&_input]:min-w-0 [&_input]:[outline:none] [&_input]:[border:0] [&_input]:[background:none] [&_input]:text-[#18181b] [&_input]:text-xs [.reportListFilters_&]:flex [.reportListFilters_&]:items-center [.reportListFilters_&]:gap-2 [.reportListFilters_&]:min-w-45',
  reportSpaceFilter:
    '[&]:flex [&]:items-center [&]:relative @max-[601px]/workspace:[&]:max-w-[135px] [&_select]:h-10.5 [&_select]:[appearance:none] [&_select]:[border:1px_solid_#e4e4e7] [&_select]:rounded-[10px] [&_select]:pt-0 [&_select]:pr-8.5 [&_select]:pb-0 [&_select]:pl-3 [&_select]:bg-white [&_select]:text-xs @max-[601px]/workspace:[&_select]:text-xs @max-[601px]/workspace:[&_select]:w-full [&_svg]:absolute [&_svg]:right-3 [&_svg]:pointer-events-none',
  reportTableScroll:
    '[&]:overflow-x-auto [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [.reportListPage_>_&]:[flex:1]',
  reportListTable:
    "[&]:w-full [&]:min-w-240 [&]:[table-layout:fixed] [&]:border-collapse [&]:text-sm [&_th]:text-left [&_th]:text-[#71717a] [&_th]:font-medium [&_th]:h-10.5 [&_th]:[background:#fafafa] [&_td]:h-[59px] [&_td]:[border-top:1px_solid_#e4e4e7] [&_td]:text-[#71717a] [&_td]:pr-2.5 [&_td]:[padding-block:0] [&_tr]:cursor-pointer [&_tbody_tr:hover]:[background:#f5f5f7] [&_td:nth-child(2)]:font-normal [&_td:nth-child(2)]:text-[#27272a] [&_td:nth-child(2)_a]:flex [&_td:nth-child(2)_a]:items-center [&_td:nth-child(2)_a]:min-h-14.5 [&_td:first-child]:p-0 [&_td:first-child]:text-center [&_td:last-child_b]:text-[#18181b] [&_td:last-child_b]:mr-[3px] [&_td:last-child_b]:font-medium [&_td:last-child_b]:text-xs [&_td:last-child_small]:text-xs [&_tr[data-unread='true']]:[background:#fafafa] [&_tr[data-unread='true']_td:nth-child(2)]:font-semibold [.reportsPage_&_tbody_tr]:[transition:box-shadow_160ms,_background_160ms] [.reportsPage_&_tbody_tr:hover]:[background:#faf7f8] [.reportsPage_&_tbody_tr:hover]:[box-shadow:inset_3px_0_#7a1f2e] [.reportsPage_&]:min-w-155",
  reportDotCol: '[&]:w-13',
  reportTypeCol: '[&]:w-30.5',
  reportSpaceCol: '[&]:w-40.5',
  reportAuthorCol: '[&]:w-35.5',
  reportDateCol: '[&]:w-[163px]',
  reportMetricCol: '[&]:w-37',
  reportUnread:
    '[&]:inline-block [&]:w-1.5 [&]:h-1.5 [&]:rounded-[50%] [&]:[background:#2563eb]',
  reportType:
    '[&]:rounded-[6px] [&]:pt-[3px] [&]:pr-2 [&]:pb-[3px] [&]:pl-2 [&]:text-xs [&]:block',
  reaction: '[.reportType&]:[background:#eef1fc] [.reportType&]:text-[#4756a5]',
  confirmed:
    '[.reportType&]:text-[#6b7280] [.reportType&]:[background:#f3f4f6]',
  reportSpacePill:
    '[&]:inline-block [&]:p-0 [&]:[background:none] [&]:text-[#52525b] [&]:rounded-[5px] [&]:text-xs',
  reportListNote:
    '[&]:text-[#a1a1aa] [&]:mt-[13px] [&]:mr-0 [&]:mb-[13px] [&]:ml-0 [&]:text-xs [&]:text-center',
  reportWeekBar:
    '[&]:flex [&]:[align-items:end] [&]:gap-4 [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:[background:#fafafa] [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [&]:mb-4 [&]:[padding-block:12px] @max-[601px]/workspace:[&]:gap-2 @max-[601px]/workspace:[&]:p-3 [&_p]:mt-0 [&_p]:mr-0 [&_p]:mb-3 [&_p]:ml-auto [&_p]:text-[#a1a1aa] [&_p]:text-xs @max-[1201px]/workspace:[&_p]:hidden',
  reportWeekSelect:
    '[&]:grid [&]:gap-1.5 [&]:text-xs [&]:text-[#71717a] @max-[851px]/workspace:[&]:[flex:1] @max-[851px]/workspace:[&]:min-w-0 [&_>_div]:relative [&_select]:[border:1px_solid_#e4e4e7] [&_select]:rounded-[9px] [&_select]:h-10.5 [&_select]:w-60 [&_select]:[appearance:none] [&_select]:bg-white [&_select]:pt-0 [&_select]:pr-9 [&_select]:pb-0 [&_select]:pl-3 [&_select]:text-[#18181b] [&_select]:text-sm [&_select]:font-semibold @max-[601px]/workspace:[&_select]:w-full @max-[601px]/workspace:[&_select]:pr-[25px] @max-[601px]/workspace:[&_select]:pl-2 @max-[601px]/workspace:[&_select]:text-xs @min-[601px]/workspace:@max-[851px]/workspace:[&_select]:w-full [&_svg]:absolute [&_svg]:right-3 [&_svg]:top-3.5 [&_svg]:pointer-events-none @max-[601px]/workspace:[&_svg]:right-1.5',
  reportVersus: '[&]:text-[#a1a1aa] [&]:pb-[13px] [&]:text-xs',
  reportComparison:
    '[&]:grid [&]:[grid-template-columns:380px_minmax(0,_1fr)] [&]:[align-items:start] [&]:gap-4 @max-[851px]/workspace:[&]:[grid-template-columns:1fr] @min-[851px]/workspace:@max-[1201px]/workspace:[&]:[grid-template-columns:330px_minmax(0,_1fr)]',
  reportCompareMetrics:
    '[&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 @max-[601px]/workspace:[&]:overflow-x-auto [&_table]:border-collapse [&_table]:w-full [&_table]:mt-2.5 [&_table]:text-xs @max-[601px]/workspace:[&_table]:text-xs @max-[601px]/workspace:[&_table]:min-w-0 @max-[601px]/workspace:[&_table]:[table-layout:fixed] [&_th]:text-left [&_th]:font-normal [&_th]:text-[#71717a] [&_thead]:text-[#a1a1aa] [&_thead]:text-xs [&_tr]:h-[43px] [&_tr]:[border-bottom:1px_solid_#f0f0f2] [&_tbody_tr:last-child]:[border:0] [&_td]:[text-align:right] [&_td]:whitespace-nowrap @max-[601px]/workspace:[&_td]:whitespace-normal @max-[601px]/workspace:[&_td]:[overflow-wrap:anywhere] [&_td:last-child]:text-xs @max-[601px]/workspace:[&_td:last-child]:text-xs [&_td_svg]:[display:inline] [&_td_svg]:[vertical-align:middle] [&_tbody_tr:hover]:[background:#f5f5f7] @max-[601px]/workspace:[&_th:first-child]:w-[30%]',
  reportComparisonRow:
    '[&:hover]:[background:#f5f5f7] [&]:grid [&]:[grid-template-columns:96px_minmax(0,_1fr)_64px] [&]:items-center [&]:gap-4 [&]:min-h-[49px] [&]:text-xs [&]:text-[#52525b] [&]:rounded-[5px] @max-[601px]/workspace:[&]:[grid-template-columns:78px_minmax(0,_1fr)_52px] @max-[601px]/workspace:[&]:gap-2 @max-[601px]/workspace:[&]:text-xs [&_>_div_>_div]:flex [&_>_div_>_div]:items-center [&_>_div_>_div]:h-4.5 [&_>_div_>_div]:gap-2 [&_i]:inline-block [&_i]:h-2 [&_i]:rounded-[3px] [&_small]:text-xs [&_b]:text-xs [&_b]:font-medium [&_b]:[text-align:right] [&_b]:flex [&_b]:items-center [&_b]:[justify-content:end] [&_b]:gap-1',
  reportCompareChart: '[&]:min-h-95.5',
  reportComparisonSummary:
    '[&]:grid [&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [&]:mt-4 [&]:pt-4 [&]:pr-4.5 [&]:pb-4 [&]:pl-4.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[12px] [&]:[background:#fafafa] [&]:gap-4 @max-[601px]/workspace:[&]:[grid-template-columns:1fr] [&_div]:grid [&_div]:gap-1.5 [&_span]:text-[#71717a] [&_span]:text-xs [&_b]:text-sm [&_b]:font-semibold',
  reportExportDialog:
    '[&]:pt-6! [&]:pr-0! [&]:pb-0! [&]:pl-0! [&]:gap-0! [&]:overflow-auto @max-[601px]/workspace:[&]:max-h-[90dvh] [&_>_h2]:mt-0 [&_>_h2]:mr-7 [&_>_h2]:mb-0 [&_>_h2]:ml-7 [&_>_h2]:text-xl [&_>_h2]:leading-[24px] @max-[601px]/workspace:[&_>_h2]:mr-5 @max-[601px]/workspace:[&_>_h2]:ml-5 @max-[601px]/workspace:[&_>_h2]:text-xl [&_>_[data-workspace]]:text-sm [&_>_button]:right-[27px] [&_>_button]:top-[25px] [&_>_button]:w-9 [&_>_button]:h-9 [&_>_button]:grid [&_>_button]:place-items-center [&_>_button]:rounded-[12px] [&_>_button]:[background:#f5f5f7] [&_>_button]:[opacity:1]',
  reportExportSubtitle:
    '[&]:text-[#71717a] [&]:text-xs [&]:mt-1 [&]:mr-7 [&]:mb-[13px] [&]:ml-7 [&]:leading-[18px] @max-[601px]/workspace:[&]:text-xs @max-[601px]/workspace:[&]:mr-5 @max-[601px]/workspace:[&]:ml-5',
  reportExportGrid:
    '[&]:grid [&]:[grid-template-columns:minmax(0,_570px)_minmax(0,_290px)] [&]:[border-top:1px_solid_#e4e4e7] @max-[601px]/workspace:[&]:[grid-template-columns:1fr] @min-[601px]/workspace:@max-[851px]/workspace:[&]:[grid-template-columns:minmax(0,_1.5fr)_minmax(0,_1fr)]',
  reportExportOptions:
    '[&]:pt-6 [&]:pr-7 [&]:pb-6 [&]:pl-7 [&]:[padding-block:18px] @max-[601px]/workspace:[&]:pt-4 @max-[601px]/workspace:[&]:pr-5 @max-[601px]/workspace:[&]:pb-4 @max-[601px]/workspace:[&]:pl-5 @min-[601px]/workspace:@max-[851px]/workspace:[&]:p-5 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:mt-0 [&_h3]:mr-0 [&_h3]:mb-1.5 [&_h3]:ml-0',
  reportExportOption:
    "[&]:flex [&]:items-center [&]:min-h-11 [&]:gap-2.5 [&]:text-xs [&]:[border-bottom:1px_solid_#f0f0f2] [&]:font-semibold @max-[851px]/workspace:[&]:text-xs [&_input]:w-4 [&_input]:h-4 [&_input]:[accent-color:#18181b] [&_input]:[flex:none] [&:has(small)]:min-h-15.5 [&_small]:block [&_small]:font-normal [&_small]:text-[#a1a1aa] [&_small]:text-xs [&_small]:mt-[3px] [&_[data-slot='checkbox']]:w-4.5 [&_[data-slot='checkbox']]:h-4.5 [&_[data-slot='checkbox']]:rounded-[6px] [&_[data-state='checked']]:[background:#18181b] [&_[data-state='checked']]:[border-color:#18181b] [&_button[data-slot='checkbox']]:w-4.5 [&_button[data-slot='checkbox']]:min-w-4.5 [&_button[data-slot='checkbox']]:max-w-4.5 [&_button[data-slot='checkbox']]:h-4.5 [&_button[data-slot='checkbox']]:min-h-4.5 [&_button[data-slot='checkbox']]:max-h-4.5 [&_button[data-slot='checkbox']]:p-0",
  reportExportHint:
    '[&]:text-[#a1a1aa] [&]:text-xs [&]:mt-[7px] [&]:mr-0 [&]:mb-6 [&]:ml-0 @max-[601px]/workspace:[&]:mb-4',
  reportOrientation:
    '[&]:[border:0] [&]:p-0 [&]:mt-4.5 [&]:mr-0 [&]:mb-5 [&]:ml-0 [&_legend]:text-xs [&_legend]:font-semibold [&_legend]:mb-2.5 [&_>_div]:flex [&_>_div]:gap-0 [&_>_div]:p-1 [&_>_div]:[background:#f5f5f7] [&_>_div]:rounded-[12px] [&_label]:[flex:1] [&_label]:relative [&_input]:absolute [&_input]:[opacity:0] [&_span]:grid [&_span]:place-items-center [&_span]:h-10 [&_span]:[border:0] [&_span]:rounded-[9px] [&_span]:text-xs [&_span]:cursor-pointer [&_span]:text-[#71717a] [&_input:checked_+_span]:[border:0] [&_input:checked_+_span]:bg-white [&_input:checked_+_span]:font-semibold [&_input:checked_+_span]:[box-shadow:0_1px_3px_#18181b1a] [&_input:checked_+_span]:text-[#18181b] [&_input:focus-visible_+_span]:[outline:2px_solid_#7a1f2e] [&_input:focus-visible_+_span]:[outline-offset:2px]',
  reportFilename:
    '[&]:grid [&]:gap-2.5 [&]:text-xs [&]:font-semibold [&_input]:[border:1px_solid_#e4e4e7] [&_input]:rounded-[10px] [&_input]:h-11 [&_input]:pt-0 [&_input]:pr-3 [&_input]:pb-0 [&_input]:pl-3 [&_input]:text-xs [&_input]:font-normal [&_input]:min-w-0',
  reportPreview:
    '[&]:[background:#f5f5f7] [&]:[border-left:1px_solid_#e4e4e7] [&]:pt-6 [&]:pr-7 [&]:pb-6 [&]:pl-7 [&]:flex [&]:flex-col [&]:items-center [&]:justify-center [&]:gap-4.5 @max-[601px]/workspace:[&]:p-5 @max-[601px]/workspace:[&]:hidden @min-[601px]/workspace:@max-[851px]/workspace:[&]:p-5 [&_>_span]:self-start [&_>_span]:text-xs [&_>_span]:text-[#71717a] [&_>_small]:text-xs [&_>_small]:text-[#a1a1aa] [&_>_small]:text-center',
  reportPaper:
    '[&]:w-full [&]:[aspect-ratio:0.767] [&]:bg-white [&]:[border:1px_solid_#e4e4e7] [&]:[box-shadow:0_5px_15px_#18181b08] [&]:rounded-[5px] [&]:p-4 [&]:overflow-hidden [&_>_b]:text-xs [&_>_small]:text-xs [&_>_small]:block [&_>_small]:text-[#a1a1aa] [&_>_small]:mt-1',
  landscape: '[.reportPaper&]:[aspect-ratio:1.414]',
  previewMetrics:
    '[&]:flex [&]:justify-between [&]:gap-1.5 [&]:mt-[13px] [&]:mr-0 [&]:mb-[9px] [&]:ml-0 [&_b]:text-base [&_small]:text-xs [&_small]:text-[#71717a] [&_small]:ml-0.5 [&_i]:w-[33.33%] [&_i]:h-9 [&_i]:[border:1px_solid_#e4e4e7] [&_i]:rounded-[3px]',
  previewBars:
    '[&]:h-19.5 [&]:flex [&]:gap-[5px] [&]:[align-items:end] [&]:[border-bottom:1px_solid_#e4e4e7] [&]:p-1.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[3px] [&_i]:w-7.5 [&_i]:[background:#418f7b] [&_i]:[border-top:8px_solid_#efc3b0] [&_i]:[flex:1] [&_i]:[border:0]',
  previewSection:
    '[&]:mt-2 [&]:h-6.5 [&]:[border:1px_solid_#e4e4e7] [&]:rounded-[3px] [&_span]:text-xs [&_span]:text-[#71717a] [&_i]:block [&_i]:h-1 [&_i]:[background:#e4e4e7] [&_i]:mt-[5px] [&_i]:w-[90%] [&_i:last-child]:w-[65%] [&:only-of-type]:h-12.5',
  reportExportFooter:
    "[&]:[border-top:1px_solid_#e4e4e7] [&]:pt-4.5 [&]:pr-7 [&]:pb-4.5 [&]:pl-7 [&]:flex [&]:items-center [&]:gap-2 [&]:[padding-block:17px] @max-[601px]/workspace:[&]:pt-4 @max-[601px]/workspace:[&]:pr-5 @max-[601px]/workspace:[&]:pb-4 @max-[601px]/workspace:[&]:pl-5 @max-[601px]/workspace:[&]:flex-wrap [&_>_div]:[flex:1] [&_>_div]:text-[#b45309] [&_>_div]:text-xs @max-[601px]/workspace:[&_>_div]:[flex-basis:100%] [&_button]:min-h-9.5 [&_button]:rounded-[9px] [&_button]:text-xs [&_button]:h-9.5 @max-[601px]/workspace:[&_button:first-of-type]:ml-auto [&_[data-variant='default']]:[background:#18181b] [&_[data-variant='default']]:text-white [&_[data-variant='default']:hover]:[background:#303034]",
  reportFilterRoot: '[&]:mr-auto @max-[601px]/workspace:[&]:w-full',
  previewTitle:
    '[&]:block [&]:h-[9px] [&]:w-[60%] [&]:[background:#27272a] [&]:rounded-[2px]',
  previewSubtitle:
    '[&]:block [&]:h-[5px] [&]:w-[42%] [&]:[background:#d4d4d8] [&]:rounded-[2px] [&]:mt-[9px]',
  reportMobileDates:
    '[&]:hidden @max-[601px]/workspace:[&]:grid @max-[601px]/workspace:[&]:[grid-template-columns:repeat(8,_minmax(0,_1fr))] @max-[601px]/workspace:[&]:text-center @max-[601px]/workspace:[&]:text-[#a1a1aa] @max-[601px]/workspace:[&]:text-xs @max-[601px]/workspace:[&]:mt-[-12px] @max-[601px]/workspace:[&_span:last-child]:text-[#18181b] @max-[601px]/workspace:[&_span:last-child]:font-semibold',
  reportListPage:
    "[.reportsPage&]:flex [.reportsPage&]:flex-col [.reportsPage&]:min-h-[calc(100dvh_-_104px)] [&_>_nav[aria-label='페이지_탐색']]:mt-auto [&_>_nav[aria-label='페이지_탐색']]:pt-6 [&_>_[data-slot='pagination']]:mt-auto [&_>_[data-slot='pagination']]:pt-6",
  'ml-auto':
    '[.reportListFilters_>_&]:ml-auto [.reportListFilters_>_&]:flex-wrap [.reportListFilters_>_&]:justify-end',
};

export function reportsClassNames(value: string | undefined) {
  return resolveStyles(value, styles, utilityOnly);
}
