'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { FileText, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useCardMotion } from '@/lib/motion/use-card-motion';
import { kindLabels, type DepartmentDocument } from '../schemas/board';
export function DepartmentDocumentCard({ doc }: { doc: DepartmentDocument }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useCardMotion(ref, false);
  return (
    <Link
      ref={ref}
      href={`/documents/${doc.id}`}
      aria-label={`${doc.title} 문서 열기`}
      draggable={false}
      className="group grid shrink-0 gap-3 rounded-[18px] bg-white p-[15px] text-foreground no-underline shadow-[0_2px_5px_#18181b05] outline-none hover:shadow-[0_9px_24px_#21182112] focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex min-h-5 items-center justify-between gap-2 text-muted-foreground">
        {doc.kind === 'general' ? (
          <FileText size={16} aria-hidden />
        ) : (
          <Badge variant="secondary" className="bg-[#f6e7ea] text-primary">
            {kindLabels[doc.kind]}
          </Badge>
        )}
        <ArrowUpRight
          size={15}
          aria-hidden
          className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </div>
      <h3 className="text-sm leading-relaxed font-semibold [overflow-wrap:anywhere]">
        {doc.title}
      </h3>
      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {doc.body.replace(/#+\s*/g, '').replace(/\n/g, ' ')}
      </p>
      {doc.status === '반려' && doc.reason && (
        <div className="rounded-xl bg-[#fdf1ea] p-2.5 text-xs text-[#994016]">
          <b>반려 사유</b>
          <p className="mt-1 line-clamp-2">{doc.reason}</p>
        </div>
      )}
      <footer className="flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <UserAvatar name={doc.author} size="stack" />
          {doc.author}
        </span>
        <time dateTime={doc.updatedAt}>
          {doc.updatedAt.slice(0, 10).replaceAll('-', '.')} 수정
        </time>
      </footer>
    </Link>
  );
}
