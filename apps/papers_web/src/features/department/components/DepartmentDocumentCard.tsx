'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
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
      className="group relative grid shrink-0 gap-3 rounded-xl bg-white p-[15px] text-foreground no-underline shadow-none outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <ArrowUpRight
        size={15}
        aria-hidden
        className="pointer-events-none absolute right-[15px] top-[15px] text-muted-foreground"
      />
      {doc.kind !== 'general' && (
        <div className="flex min-h-5 items-center pr-6">
          <Badge
            variant="secondary"
            className="bg-[#f6e7ea] text-[10px] text-primary"
          >
            {kindLabels[doc.kind]}
          </Badge>
        </div>
      )}
      <h3 className="my-0 pr-6 text-sm leading-relaxed font-semibold [overflow-wrap:anywhere]">
        {doc.title}
      </h3>
      {doc.body.trim() && (
        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {doc.body.replace(/#+\s*/g, '').replace(/\n/g, ' ')}
        </p>
      )}
      {doc.status === '반려' && doc.reason && (
        <div className="rounded-xl bg-[#fdf1ea] p-2.5 text-xs text-[#994016]">
          <b>반려 사유</b>
          <p className="mt-1 line-clamp-2">{doc.reason}</p>
        </div>
      )}
      <footer className="flex items-center justify-between gap-2 border-t border-border/50 pt-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <UserAvatar name={doc.author} size="list" />
          {doc.author}
        </span>
        <time dateTime={doc.updatedAt}>
          {doc.updatedAt.slice(0, 10).replaceAll('-', '.')} 수정
        </time>
      </footer>
    </Link>
  );
}
