import { CalendarRange, Download, FileStack, Mail } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui';
import type { LearningOverview } from '../schemas/learning';
import type { learningActionsState } from '../utils/filters';
import { num } from '../utils/format';

/** 학습 로그 머리말: 제목 · 기간 칩 · 문서 버튼. 강좌 로그(`CourseLogList`)의 머리말과 같은 모양 */
export function DashboardHeader({
  sourcePicker,
  overview,
  periodLabel,
  acts,
  csvAvailable,
  onCsv,
  onSummary,
  onParent,
}: {
  sourcePicker?: React.ReactNode;
  overview?: LearningOverview;
  periodLabel?: string;
  acts: ReturnType<typeof learningActionsState>;
  csvAvailable?: boolean;
  onCsv: () => void;
  onSummary: () => void;
  onParent: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex flex-col items-start gap-2.5">
        {/* DEFAULT: 기획서 v8 화면 제목 기본값 "학습 로그" */}
        <PageTitle>학습 로그</PageTitle>
        {/* 강좌 로그 PeriodChip과 같은 칩. 바탕색도 그 화면 값을 그대로 쓴다 */}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f3f6] px-3 py-1.5 text-xs text-muted-foreground">
          <CalendarRange size={13} aria-hidden />
          {periodLabel ??
            (overview
              ? `${period(overview.weeks)} · 콘텐츠 ${num(overview.meta.contents)}개 · 학습자 ${num(overview.meta.learners)}명`
              : '학습 로그를 불러오고 있어요…')}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sourcePicker}
        <Button
          variant="outline"
          disabled={csvAvailable === undefined ? acts.off : !csvAvailable}
          title={csvAvailable ? undefined : acts.hint}
          onClick={onCsv}
        >
          <Download aria-hidden />
          CSV 저장
        </Button>
        <Button
          variant="outline"
          disabled={acts.off}
          title={acts.hint}
          onClick={onSummary}
        >
          <FileStack aria-hidden />
          통합 보고서 생성
        </Button>
        <Button
          disabled={acts.parentOff}
          title={acts.parentOff ? acts.hint : undefined}
          onClick={onParent}
        >
          <Mail aria-hidden />
          학부모 보고서 생성
        </Button>
      </div>
    </header>
  );
}

/** 'YYYY-MM-DD' 주 목록 → '2025.01.01 ~ 2025.02.28' */
function period(weeks: readonly { start: string; end: string }[]) {
  const dot = (iso: string) => iso.replaceAll('-', '.');
  return `${dot(weeks[0].start)} ~ ${dot(weeks.at(-1)!.end)}`;
}
