'use client';
// 필터 바: 학습자 → 기간(시작·끝 주차) → 강의·난이도·기기 → 초기화 · 데이터 신뢰도. 스크롤해도 위에 붙어 있다.
// 칸 모양은 강좌 로그의 정렬 선택과 같은 공통 FormSelect(회색 바탕, 테두리 없음)를 쓴다.
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { Button, FormSelect } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { LearnerSummary, LearningOverview } from '../schemas/learning';
import {
  effectiveFilter,
  isDefaultFilter,
  learnersInFilter,
  type LearningFilter,
} from '../utils/filters';
import {
  DEVICES,
  LEVEL_KEYS,
  LEVEL_NAMES,
  type LearningCalendar,
} from '../utils/format';
import { cardBox, HoverTip } from './ChartCard';
import { LearnerCombobox } from './LearnerCombobox';

const ALL = 'all';
// 고른 필터는 버건디로 표시한다
const onClass = 'bg-accent text-primary';

export function LearningFilters({
  overview,
  learners,
  filter,
  cal,
  trust,
  onChange,
}: {
  overview: LearningOverview;
  learners: readonly LearnerSummary[];
  filter: LearningFilter;
  cal: LearningCalendar;
  trust: { text: string; tip: string };
  onChange: (change: Partial<LearningFilter>) => void;
}) {
  // 후보 목록도 화면·CSV와 같은 필터를 쓴다(학습자를 고르면 기기는 전체)
  const ef = effectiveFilter(filter);
  const weekOptions = cal.weeks.map((_, i) => (
    <option key={i} value={String(i)}>
      {`${i + 1}주차 · ${cal.weekLabel(i)}`}
    </option>
  ));
  const select = (
    key: 'track' | 'level' | 'device',
    label: string,
    allLabel: string,
    options: { value: string; label: string }[],
    disabled = false,
  ) => (
    <div
      className="min-w-0"
      title={disabled ? '학습자 보기에서는 기기 필터를 쓰지 않아요' : undefined}
    >
      <FormSelect
        aria-label={label}
        value={(!disabled && filter[key]) || ALL}
        disabled={disabled}
        onValueChange={(v) => onChange({ [key]: v === ALL ? null : v })}
        className={cn('w-auto', filter[key] && !disabled && onClass)}
      >
        {[{ value: ALL, label: allLabel }, ...options].map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </FormSelect>
    </div>
  );
  return (
    <div
      role="group"
      aria-label="대시보드 필터"
      className={cn(
        cardBox,
        'sticky top-0 z-20 flex flex-wrap items-center gap-2 p-2.5 shadow-[0_1px_2px_rgb(0_0_0/.04)]',
      )}
    >
      <div className="w-full narrow:w-auto">
        <LearnerCombobox
          learners={learnersInFilter(learners, overview, ef)}
          search={(q) => learnersInFilter(learners, overview, ef, q)}
          value={filter.learner}
          onChange={(learner) => onChange({ learner })}
        />
      </div>
      {/* 기간은 시작·끝 주차를 한 묶음으로 둬 줄이 바뀔 때 "–"만 혼자 남지 않게 한다 */}
      <div className="flex min-w-0 items-center gap-2">
        <FormSelect
          aria-label="시작 주차"
          value={String(filter.from)}
          onValueChange={(v) => onChange({ from: +v })}
          className="w-44"
        >
          {weekOptions}
        </FormSelect>
        <span aria-hidden className="text-muted-foreground">
          –
        </span>
        <FormSelect
          aria-label="끝 주차"
          value={String(filter.to)}
          onValueChange={(v) => onChange({ to: +v })}
          className="w-44"
        >
          {weekOptions}
        </FormSelect>
      </div>
      {select(
        'track',
        '강의',
        '전체 강의명',
        overview.tracks.map((t) => ({ value: t, label: t })),
      )}
      {select(
        'level',
        '난이도',
        '전체 난이도',
        LEVEL_KEYS.map((k, i) => ({ value: k, label: LEVEL_NAMES[i] })),
      )}
      {select(
        'device',
        '기기',
        '전체 기기',
        DEVICES.map((d) => ({ value: d, label: d })),
        !!filter.learner,
      )}
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground"
        disabled={isDefaultFilter(filter, cal.lastWeek)}
        onClick={() =>
          onChange({
            from: 0,
            to: cal.lastWeek,
            learner: null,
            track: null,
            level: null,
            device: null,
          })
        }
      >
        <RotateCcw aria-hidden />
        초기화
      </Button>
      <HoverTip tip={trust.tip}>
        <span
          tabIndex={0}
          className="inline-flex h-[30px] items-center gap-1.5 rounded-full bg-(--pb-performance-bg) px-2.5 text-xs font-semibold whitespace-nowrap text-(--pb-success) narrow:ml-auto"
        >
          <ShieldCheck size={14} aria-hidden />
          {trust.text}
        </span>
      </HoverTip>
    </div>
  );
}
