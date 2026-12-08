'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { ArrowUpRight, Check, FileCheck2, Inbox } from 'lucide-react';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useCardMotion } from '@/lib/motion/use-card-motion';
import { kindLabels, type DepartmentDocument } from '../schemas/board';
import { departmentName } from '../utils/identity';
function ReportCard({ doc }: { doc: DepartmentDocument }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useCardMotion(ref, false);
  return (
    <Link
      ref={ref}
      href={`/documents/${doc.id}`}
      aria-label={`${doc.title} 보고 문서 열기`}
      draggable={false}
      className="group flex min-h-[360px] flex-col overflow-hidden rounded-[20px] border border-[#e6e0d8] bg-white text-foreground no-underline shadow-[0_4px_18px_#30251b08] outline-none transition-shadow hover:shadow-[0_14px_36px_#30251b16] focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="relative flex min-h-[210px] flex-col gap-5 border-b border-[#e9e1d6] bg-[#f7f3ec] p-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8a7764]">
            PAPERS · REPORT
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#7a1f2e25] px-2 py-1 text-[10px] font-semibold text-primary">
            <Check size={11} />
            확정
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[#8a7764]">
          <FileCheck2 size={14} />
          {kindLabels[doc.kind]}
        </div>
        <h2 className="line-clamp-3 text-xl leading-[1.5] font-bold tracking-tight text-[#33271f] [overflow-wrap:anywhere]">
          {doc.title}
        </h2>
        <div aria-hidden className="mt-auto flex gap-1.5">
          <span className="h-0.5 w-8 bg-primary/60" />
          <span className="h-0.5 w-3 bg-primary/20" />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-5 p-6">
        <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {doc.body.replace(/#+\s*/g, '').replace(/\n/g, ' ') ||
            '문서를 열어 보고 내용을 확인하세요.'}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <UserAvatar name={doc.author} size="stack" />
            <div>
              <p className="text-xs font-semibold">
                {doc.author}
                <span className="ml-1.5 font-normal text-muted-foreground">
                  {departmentName[doc.department]}
                </span>
              </p>
              <time
                dateTime={doc.updatedAt}
                className="text-[11px] text-muted-foreground"
              >
                {doc.updatedAt.slice(0, 10).replaceAll('-', '.')} 최종 수정
              </time>
            </div>
          </div>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-primary transition-colors group-hover:bg-primary group-hover:text-white">
            <ArrowUpRight size={17} />
          </span>
        </div>
      </div>
    </Link>
  );
}
export function DepartmentReportGrid({
  documents,
  filtered,
}: {
  documents: DepartmentDocument[];
  filtered: boolean;
}) {
  if (!documents.length)
    return (
      <div className="grid min-h-[320px] place-content-center justify-items-center gap-3 rounded-[24px] border border-dashed border-border bg-[#faf8f4] text-center">
        <Inbox size={32} className="text-[#a18b77]" />
        <h2 className="text-lg font-semibold">
          {filtered
            ? '조건에 맞는 보고 문서가 없어요'
            : '아직 도착한 보고 문서가 없어요'}
        </h2>
        <p className="text-sm text-muted-foreground">
          {filtered
            ? '검색어나 필터를 바꿔 보세요.'
            : '부서에서 확정한 문서가 이곳에 모입니다.'}
        </p>
      </div>
    );
  return (
    <div
      aria-label="확정 보고 문서"
      className="grid grid-cols-1 items-stretch gap-5 min-[1000px]:grid-cols-2 min-[1450px]:grid-cols-3"
    >
      {documents.map((doc) => (
        <ReportCard key={doc.id} doc={doc} />
      ))}
    </div>
  );
}
