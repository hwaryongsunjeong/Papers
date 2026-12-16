import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';

// 학습 로그 정형 문서의 부품. 과목 분석 리포트(course-logs CourseReportDocument)와 같은 모양을 쓴다.

/** 표지: 출처 라벨 · 수정 불가 표시 · 제목 · 기간 */
export function ReportCover({
  label,
  title,
  meta,
}: {
  label: string;
  title: string;
  meta: ReactNode;
}) {
  return (
    <header className="rounded-2xl bg-[#f6f2ee] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-primary">{label}</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-muted-foreground">
          <Lock size={11} aria-hidden /> 정형 문서 · 수정 불가
        </span>
      </div>
      <h2 className="mt-5 mb-2 text-2xl font-bold tracking-tight">{title}</h2>
      <div className="m-0 grid gap-1 text-xs text-muted-foreground">{meta}</div>
    </header>
  );
}

export function ReportBlock({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="m-0 mb-3 text-base font-bold tracking-tight">{title}</h3>
      {children}
    </section>
  );
}

/** 요약 칸 묶음(2칸 → 넓으면 4칸) */
export function ReportCells({ children }: { children: ReactNode }) {
  return (
    <dl className="m-0 grid grid-cols-2 overflow-hidden rounded-xl border border-border/70 @min-[640px]/report:grid-cols-4">
      {children}
    </dl>
  );
}

export function ReportCell({
  label,
  first = false,
  children,
}: {
  label: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={
        first
          ? 'min-w-0 px-4 py-3.5'
          : 'min-w-0 border-l border-border/70 px-4 py-3.5 [&:nth-child(3)]:border-l-0 [&:nth-child(n+3)]:border-t @min-[640px]/report:[&:nth-child(3)]:border-l @min-[640px]/report:[&:nth-child(n+3)]:border-t-0'
      }
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="m-0 mt-1 text-[22px] leading-tight font-bold tabular-nums">
        {children}
      </dd>
    </div>
  );
}

export const Unit = ({ children }: { children: ReactNode }) => (
  <span className="ml-0.5 text-sm font-semibold text-muted-foreground">
    {children}
  </span>
);

export const Sub = ({ children }: { children: ReactNode }) => (
  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
    {children}
  </span>
);

/** 문서 안 표. 머리글은 회색 글자, 숫자 열은 오른쪽 정렬 */
export function ReportTable({
  caption,
  head,
  rows,
  numeric,
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  /** 오른쪽 정렬할 열 번호 */
  numeric: number[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border/70">
      <table className="w-full border-collapse text-[13px]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            {head.map((h, i) => (
              <th
                key={h}
                scope="col"
                className={`px-4 py-2.5 font-medium ${numeric.includes(i) ? 'text-right' : 'text-left'}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r} className="border-t border-border/70">
              {cells.map((c, i) => (
                <td
                  key={i}
                  className={`px-4 py-2 ${numeric.includes(i) ? 'text-right tabular-nums' : ''}`}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 비율 막대(0~100). label은 스크린리더용 이름(예: "수학 평균 진도") */
export function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${label} ${value}%`}
      className="inline-block h-2 w-24 overflow-hidden rounded-[4px] bg-[#ececf0] align-middle"
    >
      <i
        className="block h-full rounded-[4px] bg-primary"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </span>
  );
}
