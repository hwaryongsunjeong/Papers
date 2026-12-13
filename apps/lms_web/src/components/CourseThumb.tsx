import {
  BookOpenText,
  CodeXml,
  FlaskConical,
  Landmark,
  Languages,
  ListChecks,
  Sigma,
} from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';

export const themes: Record<Course['theme'], string> = {
  indigo: 'from-[#5b5ff0] to-[#2f2fa8]',
  coral: 'from-[#ff8a6b] to-[#e5484d]',
  mint: 'from-[#3ccfa3] to-[#11806a]',
  amber: 'from-[#ffc24b] to-[#f0782d]',
  sky: 'from-[#5ab8ff] to-[#2563d8]',
  plum: 'from-[#b26bf0] to-[#6b2fb3]',
};
export const categoryIcon = {
  수학: Sigma,
  영어: Languages,
  과학: FlaskConical,
  코딩: CodeXml,
  국어: BookOpenText,
  사회: Landmark,
} as const;

/** 더미 썸네일: 과목별 그라데이션 + 아이콘 + 짧은 제목 */
export function CourseThumb({
  course,
  className,
  large = false,
  compact = false,
}: {
  course: Course;
  className?: string;
  large?: boolean;
  /** 작은 썸네일: 글자 없이 그라데이션과 아이콘만 */
  compact?: boolean;
}) {
  const Icon =
    course.kind === 'quiz' ? ListChecks : categoryIcon[course.category];
  return (
    <div
      className={cn(
        'relative isolate aspect-[16/10] overflow-hidden bg-gradient-to-br text-white',
        themes[course.theme],
        className,
      )}
      aria-hidden
    >
      <span className="absolute -top-8 -right-8 -z-10 size-32 rounded-full bg-white/15" />
      <span className="absolute -bottom-10 left-6 -z-10 size-24 rounded-full bg-black/10" />
      {course.kind === 'quiz' && (
        <span className="absolute inset-0 -z-10 bg-[radial-gradient(circle,#ffffff2e_1.2px,transparent_1.3px)] bg-[length:14px_14px]" />
      )}
      <Icon
        className={cn(
          'absolute opacity-90',
          compact
            ? 'top-1/2 left-1/2 size-9 -translate-x-1/2 -translate-y-1/2'
            : large
              ? 'right-6 bottom-6 size-20'
              : 'right-4 bottom-4 size-12',
        )}
        strokeWidth={1.5}
      />
      {!compact && (
        <div
          className={cn(
            'absolute top-4 right-20 left-4',
            large && 'top-6 right-28 left-6',
          )}
        >
          <span className="inline-flex flex-wrap gap-1">
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-ink">
              {course.kind === 'quiz' ? '퀴즈' : '영상'}
            </span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold">
              {course.grade}
            </span>
          </span>
          <p
            className={cn(
              'm-0 mt-2 line-clamp-2 leading-snug font-extrabold [text-shadow:0_1px_8px_#0003]',
              large ? 'text-2xl' : 'text-base',
            )}
          >
            {course.title.split(':')[0]}
          </p>
        </div>
      )}
    </div>
  );
}
