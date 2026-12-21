import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';

export function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#f4f4f6] p-2 sm:p-5">
      <div className="mx-auto max-w-[820px] rounded-lg bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:px-8 sm:py-8">
        {children}
      </div>
    </div>
  );
}

// 학습 로그와 강좌 로그에서 같은 표지와 요약 칸을 사용한다.
/** 표지: 출처 라벨 · 수정 불가 표시 · 생성일 · 제목 · 기간, 아래에 요약 칸(children) */
export function ReportCover({
  label,
  title,
  issued,
  meta,
  children,
}: {
  label: string;
  title: string;
  /** 위 줄 오른쪽 날짜(YYYY.MM.DD) */
  issued?: string;
  meta: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#a22346] pb-3.5">
        <span className="text-[13px] font-semibold text-primary">{label}</span>
        <span className="inline-flex flex-wrap items-center gap-3 text-[13px] text-[#6e6267]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#fcf2f3] px-2.5 py-1 text-[11px]">
            <Lock size={11} aria-hidden /> 정형 문서 · 수정 불가
          </span>
          {issued && <span>생성일　{issued}</span>}
        </span>
      </div>
      <h2 className="mt-6.5 mb-1.25 text-[clamp(23px,4.7cqi,34px)] leading-[1.35] font-bold tracking-[-0.05em] text-[#282127] [overflow-wrap:anywhere]">
        {title}
      </h2>
      <div className="m-0 grid gap-0.5 text-[13px] text-[#6e6267]">{meta}</div>
      {children}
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

/** 요약 칸 묶음: 옅은 분홍 띠, 가운데 정렬(2칸 → 넓으면 4칸) */
export function ReportCells({ children }: { children: ReactNode }) {
  return (
    <dl className="m-0 mt-5.5 grid grid-cols-2 gap-y-4.5 rounded-[14px] bg-[#fcf2f3] py-5.25 text-center @min-[640px]/report:grid-cols-4">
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
          ? 'min-w-0 px-3'
          : 'min-w-0 border-l border-[#ead9dd] px-3 [&:nth-child(3)]:border-l-0 @min-[640px]/report:[&:nth-child(3)]:border-l'
      }
    >
      <dt className="text-[13px] leading-[1.6] text-[#6e6267]">{label}</dt>
      <dd className="m-0 mt-1.5 text-[clamp(22px,4cqi,28px)] leading-[1.35] font-bold tracking-[-0.04em] text-[#282127] tabular-nums">
        {children}
      </dd>
    </div>
  );
}

export const Unit = ({ children }: { children: ReactNode }) => (
  <span className="ml-0.75 text-[15px] font-normal tracking-normal">
    {children}
  </span>
);

export const Sub = ({ children }: { children: ReactNode }) => (
  <span className="mt-1 block text-xs font-normal tracking-normal text-muted-foreground">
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
