'use client';
import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Button,
} from '@/components/ui';
import { dateKey } from '../utils/calendarData';
import { monthGrid } from '../utils/calendarLayout';
export function CalendarDateField({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const [open, setOpen] = useState(false),
    [month, setMonth] = useState(() => new Date(`${value}T12:00`));
  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setMonth(new Date(`${value}T12:00`));
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={label}
          className="h-10 w-full justify-between rounded-lg font-normal"
        >
          <span>{value.replaceAll('-', '. ')}</span>
          <CalendarDays size={15} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4" align="start">
        <header className="mb-3 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="이전 달"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={16} />
          </Button>
          <strong className="text-sm">
            {month.getFullYear()}년 {month.getMonth() + 1}월
          </strong>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="다음 달"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            <ChevronRight size={16} />
          </Button>
        </header>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {'월화수목금토일'.split('').map((d) => (
            <span key={d} className="py-2 text-muted-foreground">
              {d}
            </span>
          ))}
          {monthGrid(month).map((d) => (
            <button
              type="button"
              key={dateKey(d)}
              aria-label={dateKey(d)}
              aria-pressed={dateKey(d) === value}
              className={`grid size-8 place-items-center rounded-lg ${dateKey(d) === value ? 'bg-primary text-white' : 'hover:bg-muted'} ${d.getMonth() !== month.getMonth() ? 'opacity-35' : ''}`}
              onClick={() => {
                onChange(dateKey(d));
                setOpen(false);
              }}
            >
              {d.getDate()}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
