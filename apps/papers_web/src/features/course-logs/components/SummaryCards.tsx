import type { CourseLog } from '../types';
import {
  comparisonBase,
  completionRate,
  ratingStats,
  thresholds,
} from '../utils/analysis';
import { DeltaChip, StatStrip, Stars, formatNumber, tone } from './parts';

/** 과목 상세 요약: 별점 평균 · 수강 시작 · 완강률 · 후기 */
export function SummaryCards({
  course,
  all,
}: {
  course: CourseLog;
  all: CourseLog[];
}) {
  const rating = ratingStats(course.reviews);
  const completion = completionRate(course);
  const base = comparisonBase(course, all);
  const low = base.value - completion >= thresholds.completionGap;
  return (
    <StatStrip
      items={[
        {
          label: '별점 평균',
          value: rating.average.toFixed(1),
          inline: <Stars value={rating.average} size={14} />,
          sub: `후기 ${course.reviews.length}건`,
        },
        {
          label: '수강 시작',
          value: formatNumber(course.started),
          unit: '명',
          sub: `완강 ${formatNumber(course.completed)}명`,
        },
        {
          label: '완강률',
          value: completion,
          unit: '%',
          valueColor: low ? tone.bad : undefined,
          inline: <DeltaChip value={completion - base.value} />,
          sub: `${base.label} ${base.value}%`,
        },
        {
          label: '후기 긍정 비율',
          value: rating.positiveShare,
          unit: '%',
          sub: `부정 ${100 - rating.positiveShare}%`,
        },
      ]}
    />
  );
}
