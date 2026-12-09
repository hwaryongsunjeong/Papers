'use client';
import { Input } from '@/components/ui';
import { dateKey, type CalendarEvent } from '../utils/calendarData';
import { eventEnd, eventStart } from '../utils/calendarLayout';
import { CalendarDateField } from './CalendarDateField';
export function CalendarDateRangeFields({
  draft,
  patch,
}: {
  draft: CalendarEvent;
  patch: (value: Partial<CalendarEvent>) => void;
}) {
  const end = eventEnd(draft);
  const endDate = draft?.allDay ? new Date(end.getTime() - 1) : end;
  const changeEnd = (date: string, time: string) => {
    if (!draft) return;
    const finish = new Date(`${date}T${draft.allDay ? '00:00' : time}`);
    if (draft.allDay) finish.setDate(finish.getDate() + 1);
    patch({ durationMs: finish.getTime() - eventStart(draft).getTime() });
  };
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="grid gap-2">
        <span className="text-xs font-medium">시작</span>
        <CalendarDateField
          label="시작 날짜"
          value={draft.date}
          onChange={(date) => patch({ date })}
        />
        <Input
          aria-label="시작 시간"
          type="time"
          required
          disabled={draft.allDay}
          value={draft.time}
          onChange={(e) => patch({ time: e.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <span className="text-xs font-medium">종료</span>
        <CalendarDateField
          label="종료 날짜"
          value={
            Number.isFinite(endDate.getTime()) ? dateKey(endDate) : draft.date
          }
          onChange={(date) =>
            changeEnd(
              date,
              Number.isFinite(end.getTime())
                ? `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
                : '10:00',
            )
          }
        />
        <Input
          type="time"
          aria-label="종료 시간"
          required
          disabled={draft.allDay}
          value={
            Number.isFinite(end.getTime())
              ? `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
              : '10:00'
          }
          onChange={(e) => changeEnd(dateKey(end), e.target.value)}
        />
      </div>
    </div>
  );
}
