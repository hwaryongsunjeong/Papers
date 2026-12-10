'use client';
import Link from 'next/link';
import { ArrowLeft, BookOpen, Clock3, Lightbulb } from 'lucide-react';
import { useDepartmentDocuments } from '@/features/department/hooks/useDepartmentDocuments';
import { workNotes, type WorkNote } from '../utils/notes';
import { workNoteActions } from '../utils/navigation';
import { WorkNoteCard } from './WorkNoteCard';
import { WorkNoteChecklist } from './WorkNoteChecklist';
import { WorkNoteSidebar } from './WorkNoteSidebar';

export function WorkNotePage({ note }: { note: WorkNote }) {
  const { identity, documents, ready } = useDepartmentDocuments();
  const actions = workNoteActions(note.slug, identity, documents);
  return (
    <article
      data-workspace
      data-work-note={note.slug}
      className="@container/note w-full max-w-[1200px] self-center min-w-0 space-y-6 pb-4"
    >
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
      >
        <ArrowLeft size={16} aria-hidden />
        홈으로
      </Link>
      <header className="relative flex flex-col items-start gap-4 overflow-hidden rounded-2xl bg-[#fbf1e6] p-6 @min-[700px]/note:p-9">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-primary">
          <BookOpen size={15} aria-hidden />
          PAPERS 업무 노트
        </div>
        <h1 className="m-0 max-w-3xl text-3xl font-bold leading-snug tracking-tight break-keep @min-[700px]/note:text-4xl">
          {note.title}
        </h1>
        <div className="max-w-2xl text-[15px] leading-relaxed text-[#68564b]">
          {note.description}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[#68564b]">
          <span className="rounded-full bg-white/75 px-3 py-1.5">
            {note.category}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock3 size={13} aria-hidden />
            {note.minutes}분 읽기
          </span>
          <span>작성 예시 · 체크리스트</span>
        </div>
      </header>
      <div className="grid items-start gap-6 @min-[900px]/note:grid-cols-[minmax(0,1fr)_250px] @min-[1100px]/note:gap-10">
        <WorkNoteSidebar
          note={note}
          identity={identity}
          actions={actions}
          ready={ready}
        />
        <div className="min-w-0 space-y-8 @min-[900px]/note:col-start-1 @min-[900px]/note:row-start-1">
          <aside className="flex items-start gap-3 rounded-xl border border-[#ead8cc] bg-[#fffaf5] p-5">
            <Lightbulb
              size={20}
              className="mt-0.5 shrink-0 text-[#a56d42]"
              aria-hidden
            />
            <div>
              <p className="mb-1 text-xs font-semibold text-[#8a5639]">
                이 노트의 핵심
              </p>
              <p className="text-[15px] leading-relaxed">{note.takeaway}</p>
            </div>
          </aside>
          {note.sections.map((section, i) => (
            <section
              key={section.title}
              id={`note-section-${i}`}
              className="scroll-mt-6"
            >
              <h2 className="m-0 mb-4 flex items-start gap-3 text-xl font-semibold leading-snug break-keep">
                <span className="mt-0.5 shrink-0 text-sm font-medium text-primary/65">
                  0{i + 1}
                </span>
                {section.title}
              </h2>
              <p className="text-[15px] leading-7 text-muted-foreground">
                {section.body}
              </p>
              <ul className="m-0 mt-4 list-none space-y-2.5 p-0">
                {section.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-3 text-[15px] leading-7"
                  >
                    <span
                      className="mt-3 size-1 shrink-0 rounded-full bg-primary/50"
                      aria-hidden
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <section
            id="note-example"
            className="scroll-mt-6 overflow-hidden rounded-2xl border border-border/80"
          >
            <header className="border-b border-border/70 bg-muted/35 p-5">
              <span className="text-xs font-semibold text-primary">
                실무에 적용하기
              </span>
              <h2 className="m-0 mt-2 text-lg font-semibold">
                {note.example.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {note.example.description}
              </p>
            </header>
            <div
              className="overflow-x-auto"
              role="region"
              aria-label="업무 노트 작성 예시 표"
              tabIndex={0}
            >
              <table className="w-full min-w-[480px] table-fixed text-left text-sm">
                <caption className="sr-only">{note.example.title}</caption>
                <thead>
                  <tr>
                    {note.example.headers.map((header) => (
                      <th
                        key={header}
                        scope="col"
                        className="border-b border-border/70 px-5 py-3 text-xs font-semibold text-muted-foreground"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {note.example.rows.map((row) => (
                    <tr
                      key={row[0]}
                      className="border-b border-border/60 last:border-0"
                    >
                      {row.map((cell, i) =>
                        i === 0 ? (
                          <th
                            key={i}
                            scope="row"
                            className="px-5 py-4 align-top text-sm font-medium leading-relaxed"
                          >
                            {cell}
                          </th>
                        ) : (
                          <td
                            key={i}
                            className="px-5 py-4 align-top text-sm leading-relaxed text-muted-foreground"
                          >
                            {cell}
                          </td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-border/70 bg-[#fdfaf7] p-5 text-[15px] leading-7">
              {note.example.conclusion}
            </p>
          </section>
          <WorkNoteChecklist key={note.slug} note={note} />
        </div>
      </div>
      <section className="border-t border-border/70 pt-6">
        <h2 className="m-0 mb-4 text-lg font-semibold">
          함께 읽으면 좋은 노트
        </h2>
        <div className="grid gap-3 @min-[700px]/note:grid-cols-2 @min-[1100px]/note:grid-cols-3">
          {workNotes
            .filter((item) => item.slug !== note.slug)
            .map((item) => (
              <WorkNoteCard key={item.slug} note={item} />
            ))}
        </div>
      </section>
    </article>
  );
}
