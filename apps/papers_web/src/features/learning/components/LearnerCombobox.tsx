'use client';
// 학습자 선택: ID 검색 + 화살표·Enter·Esc. 필터에 맞는 학습자만, 80명까지 보여 준다.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import type { LearnerSummary } from '../schemas/learning';
import { ACTIVITY_NAMES, learnerNo, num } from '../utils/format';

const LIMIT = 80;

export function Avatar({
  text,
  on,
  large,
}: {
  text: string;
  on?: boolean;
  large?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-md bg-muted font-bold text-secondary-foreground tabular-nums',
        large
          ? 'size-8 rounded-lg bg-primary text-xs text-white'
          : 'size-[26px] text-[11px]',
        on && 'bg-primary text-white',
      )}
    >
      {text}
    </span>
  );
}

export function LearnerCombobox({
  learners,
  value,
  onChange,
  search,
}: {
  /** 지금 필터에 맞는 학습자 */
  learners: readonly LearnerSummary[];
  value: string | null;
  onChange: (id: string | null) => void;
  search: (q: string) => readonly LearnerSummary[];
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const found = q ? search(q) : learners;
  const items: (LearnerSummary | null)[] = [null, ...found.slice(0, LIMIT)];
  const index = Math.min(active, items.length - 1);
  const pick = (i: number) => {
    setOpen(false);
    onChange(items[i]?.id ?? null);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setQ('');
        setActive(0);
      }}
    >
      <PopoverTrigger
        aria-label="학습자 선택"
        className={cn(
          // 강좌 로그의 공통 FormSelect와 같은 칸 모양(회색 바탕, 테두리 없음)
          'inline-flex h-9 w-full min-w-[230px] items-center gap-2 rounded-lg border-0 bg-muted/60 pr-3 pl-1.5 text-left text-xs hover:bg-muted narrow:w-auto',
          value && 'bg-accent text-primary hover:bg-accent',
        )}
      >
        <Avatar text={value ? learnerNo(value) : '전'} on={!!value} />
        <span className="truncate">
          {value ?? `전체 학습자 · ${num(learners.length)}명`}
        </span>
        <ChevronDown
          size={14}
          className="ml-auto shrink-0 text-muted-foreground"
          aria-hidden
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[min(270px,calc(100vw-32px))] border border-border p-1.5"
      >
        <Input
          type="search"
          autoFocus
          value={q}
          placeholder="학습자 ID 검색 (예: 7)"
          aria-label="학습자 ID 검색"
          autoComplete="off"
          className="mb-1 h-[38px] rounded-none border-b border-border bg-transparent text-base md:text-sm"
          onChange={(e) => {
            setQ(e.target.value);
            setActive(e.target.value ? 1 : 0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              setActive(
                Math.max(
                  0,
                  Math.min(
                    items.length - 1,
                    index + (e.key === 'ArrowDown' ? 1 : -1),
                  ),
                ),
              );
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(index);
            }
          }}
        />
        <div
          role="listbox"
          aria-label="학습자"
          className="grid max-h-80 gap-px overflow-auto"
        >
          {items.map((a, i) => (
            <button
              key={a?.id ?? 'all'}
              type="button"
              role="option"
              aria-selected={i === index}
              ref={
                i === index
                  ? (el) => el?.scrollIntoView({ block: 'nearest' })
                  : undefined
              }
              onClick={() => pick(i)}
              onPointerMove={() => setActive(i)}
              className="flex min-h-[42px] items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] aria-selected:bg-muted"
            >
              <Avatar text={a ? learnerNo(a.id) : '전'} />
              <span>
                {a ? a.id : '전체 학습자'}
                <small className="block text-xs font-normal text-muted-foreground">
                  {a
                    ? `활동 ${ACTIVITY_NAMES[a.activity] ?? '–'} · 이벤트 ${num(a.events)} · 완료 ${num(a.completed)}/${num(a.started)}`
                    : `필터에 맞는 ${num(found.length)}명 전체`}
                </small>
              </span>
              {(a ? value === a.id : !value) && (
                <span className="ml-auto font-bold text-primary">✓</span>
              )}
            </button>
          ))}
          {found.length > LIMIT ? (
            <p className="p-2 text-xs text-muted-foreground">
              {num(found.length - LIMIT)}명 더 있어요. ID를 입력해 좁혀 보세요.
            </p>
          ) : (
            !found.length && (
              <p className="p-2 text-xs text-muted-foreground">
                찾는 학습자가 없어요.
              </p>
            )
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
