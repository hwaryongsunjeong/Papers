import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Course } from '@/data/types';
import { lessonHref, neighbors } from '@/lib/course';

/** 이전·다음 수업 이동 */
export function LessonNav({
  course,
  lessonId,
}: {
  course: Course;
  lessonId: string;
}) {
  const { prev, next } = neighbors(course, lessonId);
  const box =
    'flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink no-underline transition-colors hover:border-brand/40';
  return (
    <nav className="mt-8 flex gap-3" aria-label="수업 이동">
      {prev ? (
        <Link href={lessonHref(course.id, prev)} className={box}>
          <ChevronLeft size={18} className="shrink-0 text-sub" />
          <span className="min-w-0">
            <span className="block text-xs text-sub">이전 수업</span>
            <span className="block truncate font-semibold">{prev.title}</span>
          </span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <Link
          href={lessonHref(course.id, next)}
          className={`${box} justify-end text-right`}
        >
          <span className="min-w-0">
            <span className="block text-xs text-sub">다음 수업</span>
            <span className="block truncate font-semibold">{next.title}</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-sub" />
        </Link>
      ) : (
        <Link
          href={`/courses/${course.id}`}
          className={`${box} justify-end text-right`}
        >
          <span>
            <span className="block text-xs text-sub">마지막 수업이에요</span>
            <span className="block font-semibold">강좌로 돌아가기</span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-sub" />
        </Link>
      )}
    </nav>
  );
}
