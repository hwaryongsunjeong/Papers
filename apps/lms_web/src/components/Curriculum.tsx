'use client';
import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2, FileQuestion, PlayCircle } from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';
import { clock, lessonHref, lessonsOf } from '@/lib/course';
import { useCompleted } from '@/lib/progress';

const tabs = [
  { key: 'video', label: '수업 영상' },
  { key: 'quiz', label: '퀴즈' },
] as const;

/** 커리큘럼: 기획서 v8의 "수업 영상"·"퀴즈" 탭으로 나눠 보여 준다. */
export function Curriculum({ course }: { course: Course }) {
  const [tab, setTab] = useState<'video' | 'quiz'>('video');
  const progress = useCompleted();
  const done = progress.completed(course.id);
  const lessons = lessonsOf(course);
  const shown = lessons.filter((l) => l.kind === tab);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="m-0 text-xl font-bold">커리큘럼</h2>
        <span className="text-sm text-sub">
          전체 {lessons.length}개 수업 · 완료 {done.length}개
        </span>
      </div>
      <div role="tablist" aria-label="수업 종류" className="mt-4 flex gap-2">
        {tabs.map(({ key, label }) => {
          const count = lessons.filter((l) => l.kind === key).length;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                'rounded-full border px-4 py-2 text-sm font-semibold transition-colors',
                tab === key
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-line text-sub hover:text-ink',
              )}
            >
              {label} {count}
            </button>
          );
        })}
      </div>
      <ol className="m-0 mt-4 list-none overflow-hidden rounded-2xl border border-line p-0">
        {shown.map((lesson, i) => {
          const complete = done.includes(lesson.id);
          const Icon = lesson.kind === 'video' ? PlayCircle : FileQuestion;
          return (
            <li key={lesson.id} className="border-b border-line last:border-0">
              <Link
                href={lessonHref(course.id, lesson)}
                className="group flex items-center gap-4 px-5 py-4 text-ink no-underline transition-colors hover:bg-surface"
              >
                <span className="w-6 text-sm font-semibold text-sub tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <Icon size={20} className="shrink-0 text-brand" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold group-hover:text-brand">
                    {lesson.title}
                  </span>
                  {lesson.kind === 'video' && (
                    <span className="mt-0.5 block truncate text-xs text-sub">
                      {lesson.summary}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-sub tabular-nums">
                  {lesson.kind === 'video'
                    ? clock(lesson.seconds)
                    : `객관식 ${lesson.questions.length}문항`}
                </span>
                {complete ? (
                  <CheckCircle2
                    size={19}
                    className="shrink-0 text-good"
                    aria-label="완료"
                  />
                ) : (
                  <span
                    className="size-[19px] shrink-0 rounded-full border-2 border-line"
                    aria-hidden
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </>
  );
}
