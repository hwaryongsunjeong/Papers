import { cn } from '@/lib/utils';
import { STAGES, num } from '../utils/format';
import { ChartCard, EmptyNote } from './ChartCard';
import { ProgressBar } from './CompletionLists';

const stageTone = [
  '',
  '',
  'bg-accent text-primary',
  'bg-(--pb-performance-bg) text-(--pb-success)',
];
const th =
  'sticky top-0 h-9 border-b border-border bg-card px-2.5 text-left text-xs font-medium text-muted-foreground';
const td = 'px-2.5 py-2 text-[13px] whitespace-nowrap';

/** 콘텐츠별 진도 표(마지막 학습일 순). 표 안에서만 가로·세로로 스크롤한다 */
export function ContentTableCard({
  rows,
  dayLabel,
}: {
  rows: {
    id: string;
    label: string;
    stage: number;
    progress: number;
    /** 기간 안 첫·마지막 학습일. 기간 안 활동이 없으면 null */
    first: number | null;
    last: number | null;
    events: number;
  }[];
  dayLabel: (off: number) => string;
}) {
  return (
    <ChartCard
      id="contents"
      span={12}
      title="콘텐츠별 진도"
      desc={`${num(rows.length)}개 · 마지막 학습일 순`}
    >
      {!rows.length ? (
        <EmptyNote>이 범위에 학습한 콘텐츠가 없어요.</EmptyNote>
      ) : (
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full tabular-nums">
            <thead>
              <tr>
                {[
                  '콘텐츠',
                  '트랙 · 난이도 · 종류',
                  '단계',
                  '최고 진도',
                  '학습 기간',
                ].map((h) => (
                  <th key={h} className={th}>
                    {h}
                  </th>
                ))}
                <th className={cn(th, 'text-right')}>이벤트</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-border last:border-0 hover:bg-muted/70"
                >
                  <td className={td}>{c.id}</td>
                  <td className={td}>{c.label}</td>
                  <td className={td}>
                    <span
                      className={cn(
                        'inline-flex h-[22px] items-center rounded-md bg-muted px-2 text-xs font-semibold text-secondary-foreground',
                        stageTone[c.stage],
                      )}
                    >
                      {STAGES[c.stage]}
                    </span>
                  </td>
                  <td className={td}>
                    <ProgressBar value={c.progress} />
                  </td>
                  <td className={td}>
                    {c.first === null || c.last === null ? (
                      <span className="text-muted-foreground">
                        기간 안 활동 없음
                      </span>
                    ) : (
                      dayLabel(c.first).slice(5) +
                      (c.last !== c.first
                        ? ' ~ ' + dayLabel(c.last).slice(5)
                        : '')
                    )}
                  </td>
                  <td className={cn(td, 'text-right')}>{num(c.events)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ChartCard>
  );
}
