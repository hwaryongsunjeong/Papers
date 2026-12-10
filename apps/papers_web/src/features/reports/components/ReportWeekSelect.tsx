'use client';
import { reportsClassNames } from '@/features/reports/components/reportsStyles';

import { ChevronDown } from 'lucide-react';

import { weeks } from '../__fixtures__/reportData';
import { weekName, weekDate } from '../utils/reportLabels';
export function ReportWeekSelect({
  value,
  change,
  other,
  label,
}: {
  value: number;
  change: (n: number) => void;
  other: number;
  label: string;
}) {
  return (
    <label className={reportsClassNames('reportWeekSelect')}>
      <span>{label}</span>
      <div>
        <select
          aria-label={label}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
        >
          {weeks.map((w) => (
            <option key={w} value={w} disabled={w === other}>
              {weekName(w)} ({weekDate(w)})
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </div>
    </label>
  );
}
