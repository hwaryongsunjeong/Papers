'use client';
import Link from 'next/link';
import { CheckCircle2, FileQuestion, PlayCircle } from 'lucide-react';
import type { Course } from '@/data/types';
import {
  clock,
  formatDuration,
  lessonHref,
  lessonsOf,
  quizCount,
  videoCount,
} from '@/lib/course';
import { useCompleted } from '@/lib/progress';
import { cn } from '@/lib/cn';

/** 커리큘럼: 섹션마다 영상 수업과 마지막 퀴즈를 순서대로 보여 준다 */
export function Curriculum({ course }: { course: Course }) {
  const progress = useCompleted();
  const done = progress.completed(course.id);
  const lessons = lessonsOf(course);
  const order = new Map(lessons.map((l, i) => [l.id, i + 1]));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="m-0 text-xl font-bold">커리큘럼</h2>
        <span className="text-sm text-sub">
          섹션 {course.sections.length}개 · 영상 {videoCount(course)}개 · 퀴즈{' '}
          {quizCount(course)}개 · 완료{' '}
          {done.filter((id) => lessons.some((l) => l.id === id)).length}개
        </span>
      </div>
      <div className="mt-4 space-y-4">
        {course.sections.map((section) => {
          const seconds = section.lessons.reduce(
            (sum, l) => sum + (l.kind === 'video' ? l.seconds : 0),
            0,
          );
          const finished = section.lessons.filter((l) =>
            done.includes(l.id),
          ).length;
          return (
            <section
              key={section.id}
              aria-labelledby={`${section.id}-title`}
              className="overflow-hidden rounded-2xl border border-line"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface px-5 py-3">
                <h3
                  id={`${section.id}-title`}
                  className="m-0 text-[15px] font-bold"
                >
                  {section.title}
                </h3>
                <span className="text-xs text-sub tabular-nums">
                  수업 {section.lessons.length}개 · {formatDuration(seconds)} ·
                  완료 {finished}/{section.lessons.length}
                </span>
              </div>
              <ol className="m-0 list-none p-0">
                {section.lessons.map((lesson) => {
                  const complete = done.includes(lesson.id);
                  const quiz = lesson.kind === 'quiz';
                  const Icon = quiz ? FileQuestion : PlayCircle;
                  return (
                    <li
                      key={lesson.id}
                      className="border-t border-line first:border-0"
                    >
                      <Link
                        href={lessonHref(course.id, lesson)}
                        className={cn(
                          'group flex items-center gap-4 px-5 py-4 text-ink no-underline transition-colors hover:bg-surface',
                          quiz && 'bg-brand-soft/40',
                        )}
                      >
                        <span className="w-6 text-sm font-semibold text-sub tabular-nums">
                          {String(order.get(lesson.id)).padStart(2, '0')}
                        </span>
                        <Icon size={20} className="shrink-0 text-brand" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            {quiz && (
                              <span className="shrink-0 rounded bg-brand px-1.5 py-0.5 text-[10px] font-bold text-white">
                                퀴즈
                              </span>
                            )}
                            <span className="truncate text-[15px] font-semibold group-hover:text-brand">
                              {lesson.title}
                            </span>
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
            </section>
          );
        })}
      </div>
    </>
  );
}
