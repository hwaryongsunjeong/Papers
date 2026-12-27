/** Shared geometry keeps loading placeholders aligned with the loaded page. */
export const pageLayouts = {
  employeeHome:
    '@container/home flex shrink-0 w-full max-w-[1200px] self-center min-w-0 flex-col gap-4 pb-8',
  homeColumns:
    'grid items-stretch gap-5 @min-[1000px]/home:grid-cols-[minmax(0,1fr)_300px] @min-[1150px]/home:grid-cols-[minmax(0,1fr)_340px]',
  homeDesks: 'grid flex-1 items-stretch gap-5 @min-[680px]/desks:grid-cols-2',
  board: 'flex min-h-[520px] w-full min-w-0 flex-1 flex-col gap-5',
  calendar:
    '@container/calendar flex min-w-0 w-full shrink-0 flex-1 flex-col gap-5 pb-2',
  calendarColumns:
    'grid flex-1 gap-5 @min-[1000px]/calendar:grid-cols-[200px_minmax(0,1fr)]',
  lab: '@container/lab relative flex w-full max-w-[1680px] self-center min-w-0 flex-1 flex-col gap-4',
  courseLogs:
    '@container/logs flex w-full max-w-[1200px] self-center min-w-0 flex-col gap-6 pb-10',
  // 후기 차트의 sr-only 레이블이 본문 밖에 스크롤을 만들지 않도록 위치 기준을 둔다.
  courseAnalysis:
    '@container/analysis relative flex w-full max-w-[1200px] self-center min-w-0 flex-col gap-7 pb-12',
  modelCard:
    '@container/model relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-[#f4f5f7] p-5',
} as const;
