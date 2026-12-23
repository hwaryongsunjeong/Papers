import { useState } from 'react';
import { Button } from '@/components/ui';
import { CalendarDateField } from '@/features/home/components/CalendarDateField';
import { dateRange, kstDay, periodDates } from '../utils/live-range';

export function LiveDateFilter({
  all,
  range,
  preset,
  onApply,
}: {
  all?: boolean;
  range: { from: string; to: string };
  preset: 'd7' | 'd30' | null;
  onApply: (
    selection: 'all' | 'd7' | 'd30' | { start: string; end: string },
  ) => void;
}) {
  const [today] = useState(() => kstDay(Date.now()));
  const dates = periodDates(range);
  const [start, setStart] = useState(dates.start);
  const [end, setEnd] = useState(dates.end);
  const changed = start !== dates.start || end !== dates.end;
  const error = !dateRange(start, end)
    ? '종료일은 시작일보다 빠를 수 없습니다.'
    : Date.parse(end) - Date.parse(start) >= 3660 * 86400000
      ? '조회 기간은 최대 3,660일입니다.'
      : end > today
        ? '오늘 이후의 날짜는 조회할 수 없습니다.'
        : '';
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="빠른 기간 선택"
        className="inline-flex rounded-lg bg-muted p-1"
      >
        {all !== undefined && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={all && !changed}
            className="rounded-md px-3 aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm"
            onClick={() => {
              setStart(dates.start);
              setEnd(dates.end);
              onApply('all');
            }}
          >
            전체
          </Button>
        )}
        {(['d7', 'd30'] as const).map((key) => (
          <Button
            key={key}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={preset === key && !changed}
            className="rounded-md px-3 aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm"
            onClick={() => {
              setStart(dates.start);
              setEnd(dates.end);
              onApply(key);
            }}
          >
            {key === 'd7' ? '최근 7일' : '최근 30일'}
          </Button>
        ))}
      </div>
      <div className="grid min-w-0 max-w-full grid-cols-1 items-center gap-1.5 text-xs @min-[310px]/learning:grid-cols-[1fr_auto_1fr]">
        <div>
          <span className="mb-1 block text-muted-foreground @min-[310px]/learning:hidden">
            시작일
          </span>
          <CalendarDateField label="시작일" value={start} onChange={setStart} />
        </div>
        <span
          aria-hidden
          className="hidden text-muted-foreground @min-[310px]/learning:inline"
        >
          –
        </span>
        <div>
          <span className="mb-1 block text-muted-foreground @min-[310px]/learning:hidden">
            종료일
          </span>
          <CalendarDateField label="종료일" value={end} onChange={setEnd} />
        </div>
      </div>
      {changed && (
        <Button
          size="sm"
          disabled={!!error}
          onClick={() => onApply({ start, end })}
        >
          조회
        </Button>
      )}
      {error && (
        <span role="alert" className="basis-full text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
