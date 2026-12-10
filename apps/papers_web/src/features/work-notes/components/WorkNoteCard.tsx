import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpenCheck,
  FilePenLine,
  FlaskConical,
  ScanLine,
} from 'lucide-react';
import type { WorkNote } from '../utils/notes';

const noteVisuals = {
  'weekly-report': { Icon: FilePenLine, color: 'bg-[#f9ece6] text-[#944b34]' },
  'review-ready': { Icon: BookOpenCheck, color: 'bg-[#eaf3ef] text-[#347060]' },
  'model-comparison': {
    Icon: FlaskConical,
    color: 'bg-[#f0ecf8] text-[#756099]',
  },
  'reading-reports': { Icon: ScanLine, color: 'bg-[#f7e9ed] text-primary' },
};

export function WorkNoteCard({ note }: { note: WorkNote }) {
  const { Icon, color } = noteVisuals[note.slug];
  return (
    <Link
      href={`/work-notes/${note.slug}`}
      className="group flex min-w-0 items-start gap-4 rounded-2xl border border-border/70 bg-white p-5 text-foreground transition-colors hover:border-primary/35 hover:bg-[#fdfaf8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${color}`}
      >
        <Icon size={20} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-xs text-muted-foreground">
          {note.category} · {note.minutes}분 읽기
        </p>
        <h3 className="m-0 text-base font-semibold leading-snug break-keep">
          {note.title}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {note.description}
        </p>
      </div>
      <ArrowUpRight
        size={16}
        className="mt-1 shrink-0 text-muted-foreground group-hover:text-primary"
        aria-hidden
      />
    </Link>
  );
}
