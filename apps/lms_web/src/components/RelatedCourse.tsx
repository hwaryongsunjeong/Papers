import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Course, CourseKind } from '@/data/types';
import { formatDuration, questionCount, totalDuration } from '@/lib/course';
import { CourseThumb } from './CourseThumb';

/** 짝 강좌 카드: 영상 강좌에는 퀴즈 강좌를, 퀴즈 강좌에는 영상 강좌를 보여 준다 */
export function RelatedCourse({
  course,
  from,
}: {
  course: Course;
  from: CourseKind;
}) {
  return (
    <Link
      href={`/courses/${course.id}`}
      className="group flex items-center gap-3 rounded-2xl border border-line bg-white p-3 text-ink no-underline transition-shadow hover:shadow-[0_8px_24px_#1b1d2914]"
    >
      <div className="w-24 shrink-0 overflow-hidden rounded-xl">
        <CourseThumb course={course} compact />
      </div>
      <div className="min-w-0 flex-1">
        <p className="m-0 text-[11px] font-semibold text-brand">
          {from === 'video' ? '배운 내용 확인하기' : '개념 영상 다시 보기'}
        </p>
        <p className="m-0 mt-0.5 line-clamp-2 text-sm font-bold leading-snug group-hover:text-brand">
          {course.title}
        </p>
        <p className="m-0 mt-1 text-xs text-sub">
          {course.kind === 'quiz'
            ? `${questionCount(course)}문항`
            : formatDuration(totalDuration(course))}
        </p>
      </div>
      <ArrowRight
        size={16}
        className="shrink-0 text-sub transition-transform group-hover:translate-x-0.5"
      />
    </Link>
  );
}
