'use client';
// 학습자 선택: ID 검색 + 화살표·Enter·Esc. 필터에 맞는 학습자만, 80명까지 보여 준다.
import { useState } from 'react';
import { CircleCheck, ChevronDown } from 'lucide-react';
import {
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import type { LearnerSummary } from '../schemas/learning';
import { ACTIVITY_NAMES, learnerNo, num } from '../utils/format';

type Choice = (
  LearnerSummary | { id: string; consent?: never; events?: never }
) & { name?: string };
const LIMIT = 80;

export function Avatar({
  text,
  on,
  large,
  small,
}: {
  text: string;
  on?: boolean;
  large?: boolean;
  /** 작은 칸(compact 드롭다운)용 */
  small?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-md bg-muted font-bold text-secondary-foreground tabular-nums',
        large
          ? 'size-8 rounded-lg bg-primary text-xs text-white'
          : small
            ? 'h-5 min-w-5 rounded px-1 text-[10px]'
            : 'size-[26px] text-[11px]',
        on && 'bg-primary text-white',
      )}
    >
      {text}
    </span>
  );
}

function NoConsent() {
  return (
    <span className="ml-1.5 shrink-0 rounded bg-(--pb-rejected-bg) px-1.5 py-0.5 text-[11px] font-semibold text-(--pb-warning)">
      동의 없음
    </span>
  );
}

export function LearnerCombobox({
  selectedName,
  learners,
  value,
  onChange,
  search,
  allowAll = true,
  showConsent = false,
  compact = false,
  pill = false,
}: {
  /** 지금 필터에 맞는 학습자 */
  selectedName?: string;
  learners: readonly Choice[];
  value: string | null;
  onChange: (id: string | null) => void;
  search: (q: string) => readonly Choice[];
  /** '전체 학습자' 항목을 둔다(한 명을 꼭 골라야 하면 false) */
  allowAll?: boolean;
  /** 보호자 전달 동의가 없는 학습자에 '동의 없음'을 붙인다 */
  showConsent?: boolean;
  /** 옆의 기간 토글(Segmented)과 같은 높이·테두리·모서리로 작게 */
  compact?: boolean;
  /** 학습 로그 필터 줄: 강좌 로그 탭과 같은 알약 모양(고르면 검정 바탕) */
  pill?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const found = q ? search(q) : learners;
  const shown = found.slice(0, LIMIT);
  const items: (Choice | null)[] = allowAll ? [null, ...shown] : shown;
  // 검색어를 넣으면 첫 학습자에 맞춘다('전체' 항목이 있으면 그다음)
  const firstLearner = allowAll ? 1 : 0;
  const picked = learners.find((a) => a.id === value);
  const index = Math.min(active, items.length - 1);
  const pick = (i: number) => {
    const item = items[i];
    // '전체' 항목이 없으면 빈 결과에서 Enter를 눌러도 고른 학습자를 풀지 않는다
    if (!item && !allowAll) return;
    setOpen(false);
    onChange(item?.id ?? null);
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
          // min-h-0: 문서 대화상자 기본 button 최소 높이를 따르지 않게
          'inline-flex h-9 min-h-0 w-full min-w-[230px] items-center gap-2 rounded-lg border-0 bg-muted/60 pr-3 pl-1.5 text-left text-xs hover:bg-muted narrow:w-auto',
          compact &&
            'h-[29px] rounded-[9px] border border-border bg-muted pl-1 hover:bg-muted',
          pill &&
            'w-auto min-w-0 rounded-full bg-transparent text-sm font-medium text-muted-foreground hover:bg-[#f3f3f6] hover:text-foreground',
          value &&
            (pill
              ? 'bg-[#1f1f24] text-white hover:bg-[#1f1f24] hover:text-white'
              : 'bg-accent text-primary hover:bg-accent'),
        )}
      >
        <Avatar
          text={
            value
              ? (picked?.name?.[0] ?? selectedName?.[0] ?? learnerNo(value))
              : allowAll
                ? '전'
                : '?'
          }
          on={!!value}
          small={compact}
        />
        <span className="truncate">
          {picked?.name ??
            selectedName ??
            value ??
            (allowAll
              ? `전체 학습자 · ${num(learners.length)}명`
              : '학습자 선택')}
        </span>
        {showConsent && picked && !picked.consent && <NoConsent />}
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
          placeholder="이름 또는 ID 검색"
          aria-label="학습자 이름 또는 ID 검색"
          autoComplete="off"
          className="mb-1 h-[38px] rounded-none border-b border-border bg-transparent text-base md:text-sm"
          onChange={(e) => {
            setQ(e.target.value);
            setActive(e.target.value ? firstLearner : 0);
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
              <Avatar text={a ? (a.name?.[0] ?? learnerNo(a.id)) : '전'} />
              <span>
                {a ? (a.name ?? a.id) : '전체 학습자'}
                {a?.name && (
                  <small className="ml-2 text-xs text-muted-foreground">
                    {a.id.replace(/^archive:/, '')}
                  </small>
                )}
                {showConsent && a && !a.consent && <NoConsent />}
                <small className="block text-xs font-normal text-muted-foreground">
                  {a
                    ? a.events === undefined
                      ? null
                      : `활동 ${ACTIVITY_NAMES[a.activity] ?? '–'} · 이벤트 ${num(a.events)} · 완료 ${num(a.completed)}/${num(a.started)}`
                    : `필터에 맞는 ${num(found.length)}명 전체`}
                </small>
              </span>
              {showConsent && a?.consent === true && (
                <CircleCheck
                  role="img"
                  aria-label="보호자 수신 동의"
                  className="ml-auto size-4 shrink-0 text-emerald-700"
                />
              )}
              {(a ? value === a.id : !value) && (
                <span className="ml-auto font-bold text-primary">✓</span>
              )}
            </button>
          ))}
          {found.length > LIMIT ? (
            <p className="p-2 text-xs text-muted-foreground">
              {num(found.length - LIMIT)}명 더 있음
            </p>
          ) : (
            !found.length && (
              <p className="p-2 text-xs text-muted-foreground">
                찾는 학습자가 없습니다.
              </p>
            )
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
