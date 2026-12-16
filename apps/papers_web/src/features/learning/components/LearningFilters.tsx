'use client';
// 필터 바: 학습자 → 기간(시작·끝 주차) → 트랙·난이도·기기 → 초기화 · 데이터 신뢰도. 스크롤해도 위에 붙어 있다.
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { Button, OptionSelect } from '@/components/ui';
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
// 선택된 필터는 버건디로 표시한다(공통 OptionSelect는 그대로 두고 감싸는 쪽에서 칠한다).
const onWrap =
  '[&>button]:border-primary [&>button]:bg-accent [&>button]:text-primary';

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
  const weekOptions = cal.weeks.map((_, i) => ({
    value: String(i),
    label: `${i + 1}주차 · ${cal.weekLabel(i)}`,
  }));
  const select = (
    key: 'track' | 'level' | 'device',
    label: string,
    allLabel: string,
    options: { value: string; label: string }[],
    disabled = false,
  ) => (
    <div
      className={cn(
        'min-w-0 [&>button]:min-w-0',
        filter[key] && !disabled && onWrap,
      )}
      title={disabled ? '학습자 보기에서는 기기 필터를 쓰지 않아요' : undefined}
    >
      <OptionSelect
        surface="workspace"
        label={label}
        value={(!disabled && filter[key]) || ALL}
        disabled={disabled}
        options={[{ value: ALL, label: allLabel }, ...options]}
        onChange={(v) => onChange({ [key]: v === ALL ? null : v })}
      />
    </div>
  );
  return (
    <div
      role="group"
      aria-label="대시보드 필터"
      className={cn(
        cardBox,
        'sticky top-0 z-20 flex flex-wrap items-center gap-2 p-2.5 shadow-[0_1px_3px_rgb(0_0_0/.08),0_8px_20px_rgb(0_0_0/.06)]',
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
      <span
        aria-hidden
        className="mx-1 hidden self-stretch border-l border-border narrow:block"
      />
      <OptionSelect
        surface="workspace"
        label="시작 주차"
        value={String(filter.from)}
        options={weekOptions}
        onChange={(v) => onChange({ from: +v })}
      />
      <span aria-hidden className="text-muted-foreground">
        –
      </span>
      <OptionSelect
        surface="workspace"
        label="끝 주차"
        value={String(filter.to)}
        options={weekOptions}
        onChange={(v) => onChange({ to: +v })}
      />
      <span
        aria-hidden
        className="mx-1 hidden self-stretch border-l border-border narrow:block"
      />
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
