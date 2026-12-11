'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CheckCircle2, FileQuestion, PlayCircle } from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';
import { clock, courseProgress, lessonHref, lessonsOf } from '@/lib/course';
import { useCompleted } from '@/lib/progress';

/** 상단 바의 진도 표시 */
export function LearnProgress({ course }: { course: Course }) {
  const progress = useCompleted();
  const done = progress.completed(course.id);
  const percent = courseProgress(course, done);
  return (
    <div className="ml-auto flex shrink-0 items-center gap-3">
      <div className="hidden h-2 w-32 overflow-hidden rounded-full bg-surface sm:block">
        <div
          className="h-full rounded-full bg-brand transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-sub">
        진도 <strong className="text-brand">{percent}%</strong> · {done.length}/
        {lessonsOf(course).length}
      </span>
    </div>
  );
}

/** 학습 화면 오른쪽 커리큘럼. 지금 보는 수업을 강조한다. */
export function LearnSidebar({ course }: { course: Course }) {
  const pathname = usePathname();
  const progress = useCompleted();
  const done = progress.completed(course.id);
  return (
    <aside className="border-t border-line bg-white lg:sticky lg:top-14 lg:h-[calc(100dvh-56px)] lg:overflow-y-auto lg:border-t-0 lg:border-l">
      <div className="border-b border-line px-5 py-4">
        <p className="m-0 text-xs font-semibold text-sub">커리큘럼</p>
        <p className="m-0 mt-1 line-clamp-2 text-sm font-bold">
          {course.title}
        </p>
      </div>
      {course.sections.map((section) => (
        <section key={section.title}>
          <h2 className="m-0 bg-surface px-5 py-2.5 text-xs font-bold text-sub">
            {section.title}
          </h2>
          <ol className="m-0 list-none p-0">
            {section.lessons.map((lesson) => {
              const href = lessonHref(course.id, lesson);
              const current = pathname === href;
              const complete = done.includes(lesson.id);
              const Icon = lesson.kind === 'video' ? PlayCircle : FileQuestion;
              return (
                <li key={lesson.id}>
                  <Link
                    href={href}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'flex items-start gap-3 border-l-[3px] px-5 py-3.5 text-ink no-underline transition-colors',
                      current
                        ? 'border-brand bg-brand-soft'
                        : 'border-transparent hover:bg-surface',
                    )}
                  >
                    <Icon
                      size={17}
                      className={cn(
                        'mt-0.5 shrink-0',
                        current ? 'text-brand' : 'text-sub',
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block text-sm leading-5',
                          current ? 'font-bold text-brand' : 'font-medium',
                        )}
                      >
                        {lesson.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-sub tabular-nums">
                        {lesson.kind === 'video'
                          ? clock(lesson.seconds)
                          : `객관식 ${lesson.questions.length}문항`}
                      </span>
                    </span>
                    {complete && (
                      <CheckCircle2
                        size={17}
                        className="mt-0.5 shrink-0 text-good"
                        aria-label="완료"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </aside>
  );
}
