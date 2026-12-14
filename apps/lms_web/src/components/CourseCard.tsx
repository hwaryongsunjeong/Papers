import Link from 'next/link';
import { ListChecks, PlayCircle, Users } from 'lucide-react';
import type { Course } from '@/data/types';
import {
  formatDuration,
  lessonsOf,
  questionCount,
  totalDuration,
} from '@/lib/course';
import { CourseThumb } from './CourseThumb';
import { Stars } from './Stars';

const badgeTone = {
  인기: 'bg-[#fff1e8] text-[#e0571f]',
  신규: 'bg-[#e8f8f1] text-good',
  추천: 'bg-brand-soft text-brand',
} as const;

export function CourseCard({
  course,
  progress,
}: {
  course: Course;
  /** 수강 중이면 진도(%) */
  progress?: number;
}) {
  return (
    <Link
      href={`/courses/${course.id}`}
      className="group flex flex-col text-ink no-underline"
    >
      <div className="overflow-hidden rounded-xl">
        <CourseThumb
          course={course}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1.5">
        <h3 className="m-0 line-clamp-2 text-[15px] font-bold leading-snug group-hover:text-brand">
          {course.title}
        </h3>
        <p className="m-0 flex items-center gap-1.5 text-xs text-sub">
          {course.instructor.name}
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            {course.kind === 'quiz' ? (
              <>
                <ListChecks size={12} />
                {lessonsOf(course).length}세트 · {questionCount(course)}문항
              </>
            ) : (
              <>
                <PlayCircle size={12} />
                영상 {lessonsOf(course).length}개 ·{' '}
                {formatDuration(totalDuration(course))}
              </>
            )}
          </span>
        </p>
        <p className="m-0 flex items-center gap-1.5 text-xs">
          <Stars rating={course.rating} size={12} />
          <strong className="font-semibold">{course.rating.toFixed(1)}</strong>
          <span className="text-sub">
            ({course.reviewCount.toLocaleString()})
          </span>
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <span className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold text-sub">
            {course.level}
          </span>
          {course.badge && (
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${badgeTone[course.badge]}`}
            >
              {course.badge}
            </span>
          )}
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-sub">
            <Users size={12} />
            {course.students.toLocaleString()}명
          </span>
        </div>
        {progress !== undefined && (
          <div className="mt-1.5">
            <div className="h-1.5 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-brand"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="m-0 mt-1 text-[11px] font-semibold text-brand">
              {progress}% 수강 중
            </p>
          </div>
        )}
      </div>
    </Link>
  );
}
