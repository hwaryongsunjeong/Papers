import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { recommendedNotes } from '../utils/navigation';
import { WorkNoteCard } from './WorkNoteCard';

export function HomeWorkNotes({ identity }: { identity: PreviewIdentity }) {
  const [feature, ...related] = recommendedNotes(identity);
  return (
    <section
      data-home-work-notes
      className="@container/notes mt-4 min-w-0 border-t border-border/70 pt-6"
    >
      <header className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-primary">
            <BookOpen size={14} aria-hidden />
            PAPERS WORK NOTES
          </p>
          <h2 className="m-0 text-xl font-semibold tracking-tight">
            좋은 기록이, 더 나은 다음으로
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          {identity.role === 'CEO'
            ? '보고를 해석하고 다음 결정을 준비하는 업무 노트'
            : '작성 예시부터 실무 체크리스트까지, Papers 업무 노트'}
        </p>
      </header>
      <div className="grid gap-4 @min-[950px]/notes:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Link
          href={`/work-notes/${feature.slug}`}
          className="group relative isolate flex min-h-72 min-w-0 items-center overflow-hidden rounded-2xl bg-[#fbf1e6] text-[#33241f] ring-1 ring-inset ring-[#ecd6c6]/50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          <div className="absolute inset-0 -z-10">
            <Image
              src="/images/templates-banner.webp"
              alt=""
              fill
              sizes="(max-width: 1024px) 85vw, 700px"
              className="object-cover object-[62%_center]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#fbf1e6] via-[#fbf1e6]/95 to-[#fbf1e6]/10" />
          </div>
          <div className="flex w-full flex-col items-start gap-3 p-6 @min-[600px]/notes:w-3/4 @min-[600px]/notes:p-7">
            <span className="inline-flex rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-primary">
              이번에 읽어볼 노트 · {feature.category}
            </span>
            <h3 className="m-0 mt-1 max-w-sm text-2xl font-semibold leading-snug tracking-tight break-keep">
              {feature.title}
            </h3>
            <p className="max-w-sm text-sm leading-relaxed text-[#68564b]">
              {feature.description}
            </p>
            <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-primary">
              노트 읽기
              <ArrowRight size={16} aria-hidden />
              <span className="ml-2 text-xs font-normal text-[#68564b]">
                {feature.minutes}분
              </span>
            </span>
          </div>
        </Link>
        <div className="grid min-w-0 gap-4 @min-[600px]/notes:@max-[950px]/notes:grid-cols-2">
          {related.map((note) => (
            <WorkNoteCard key={note.slug} note={note} />
          ))}
        </div>
      </div>
    </section>
  );
}
