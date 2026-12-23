'use client';
// 필터 바: 학습자 → 기간(시작·끝 주차) → 강의·난이도·기기 → 초기화 · 데이터 신뢰도. 스크롤해도 위에 붙어 있다.
// 칸은 공통 FormSelect를 쓰고, 모양은 강좌 로그 분석 탭과 같은 알약으로 바꾼다
// (12/17 사용자 결정, 공통 파일은 그대로 두고 className으로만).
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
// 강좌 로그 탭처럼: 평소엔 바탕 없이 회색 글자, 마우스를 올리면 연한 회색.
// 고른 필터(기본값과 다른 칸)는 탭의 선택 상태처럼 검정 바탕·흰 글자
const pillClass =
  'rounded-full bg-transparent px-3.5 text-sm font-medium text-muted-foreground hover:bg-[#f3f3f6] hover:text-foreground';
const onClass = 'bg-[#1f1f24] text-white hover:bg-[#1f1f24] hover:text-white';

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
        wide={key === 'track'}
        aria-label={label}
        value={(!disabled && filter[key]) || ALL}
        disabled={disabled}
        onValueChange={(v) => onChange({ [key]: v === ALL ? null : v })}
        className={cn(
          'w-auto',
          pillClass,
          key === 'track' && 'w-72 max-w-full',
          filter[key] && !disabled && onClass,
        )}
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
        // 강좌 로그 탭 줄처럼 테두리·그림자 없이(12/17 사용자 요청),
        // 칸은 본문 왼쪽 끝에 맞춘다. 위아래 간격은 카드 사이(24px)보다
        // 좁게 -my-3으로 당긴다(12/17 사용자 요청).
        // 본문 위 여백(24px)만큼 위로 붙여 스크롤할 때 그 틈으로 카드가
        // 비치지 않게 한다. 위쪽은 안쪽 여백을 6px 늘린 만큼 더 당겨 스크롤
        // 전 칸 위치는 그대로 둔다(12/18 사용자 요청).
        // 좁은 화면(681px 미만)은 필터가 4줄로 접혀 화면의 약 1/4을 가려서
        // 위에 붙이지 않고 페이지와 함께 올라가게 한다(12/21 사용자 결정)
        'sticky top-[-24px] z-20 -mt-[18px] -mb-3 flex flex-wrap items-center gap-2 rounded-none border-0 px-0 pt-3 pb-4 max-[681px]:static',
      )}
    >
      <div className="w-full narrow:w-auto">
        <LearnerCombobox
          learners={learnersInFilter(learners, overview, ef)}
          search={(q) => learnersInFilter(learners, overview, ef, q)}
          value={filter.learner}
          onChange={(learner) => onChange({ learner })}
          pill
        />
      </div>
      {/* 기간은 시작·끝 주차를 한 묶음으로 둬 줄이 바뀔 때 "–"만 혼자 남지 않게 한다 */}
      <div className="flex min-w-0 items-center gap-2">
        <FormSelect
          aria-label="시작 주차"
          value={String(filter.from)}
          onValueChange={(v) => onChange({ from: +v })}
          className={cn('w-auto', pillClass, filter.from !== 0 && onClass)}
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
          className={cn(
            'w-auto',
            pillClass,
            filter.to !== cal.lastWeek && onClass,
          )}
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
