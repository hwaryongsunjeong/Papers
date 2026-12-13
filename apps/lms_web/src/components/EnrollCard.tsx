'use client';
import Link from 'next/link';
import {
  BarChart3,
  CalendarDays,
  Clock3,
  FileQuestion,
  ListChecks,
  PlayCircle,
} from 'lucide-react';
import type { Course } from '@/data/types';
import {
  courseProgress,
  formatDuration,
  lessonHref,
  lessonsOf,
  questionCount,
  totalDuration,
} from '@/lib/course';
import { useCompleted } from '@/lib/progress';

/** 강좌 상세 오른쪽 수강 카드: 진도와 이어서 학습하기 */
export function EnrollCard({ course }: { course: Course }) {
  const progress = useCompleted();
  const lessons = lessonsOf(course);
  const done = progress.completed(course.id);
  const enrolled = progress.enrolled(course.id) || done.length > 0;
  const percent = courseProgress(course, done);
  const next = lessons.find((l) => !done.includes(l.id)) ?? lessons[0];
  const quiz = course.kind === 'quiz';
  const info = [
    { Icon: BarChart3, label: '난이도', value: course.level },
    ...(quiz
      ? [
          {
            Icon: FileQuestion,
            label: '문제 세트',
            value: `${lessons.length}세트`,
          },
          {
            Icon: ListChecks,
            label: '문항',
            value: `객관식 ${questionCount(course)}문항`,
          },
        ]
      : [
          {
            Icon: PlayCircle,
            label: '수업 영상',
            value: `${lessons.length}개`,
          },
          {
            Icon: Clock3,
            label: '영상 길이',
            value: formatDuration(totalDuration(course)),
          },
        ]),
    { Icon: CalendarDays, label: '업데이트', value: course.updatedAt },
  ];
  return (
    <div className="rounded-2xl border border-line bg-white p-6 shadow-[0_12px_32px_#1b1d290f]">
      {enrolled ? (
        <>
          <p className="m-0 text-xs font-semibold text-brand">수강 중인 강좌</p>
          <div className="mt-3 flex items-end justify-between">
            <strong className="text-3xl font-extrabold">{percent}%</strong>
            <span className="text-xs text-sub">
              {done.length} / {lessons.length} {quiz ? '세트' : '수업'} 완료
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${percent}%` }}
            />
          </div>
        </>
      ) : (
        <>
          <p className="m-0 text-xs font-semibold text-sub">학교 단체 수강권</p>
          <p className="m-0 mt-1 text-2xl font-extrabold">무료로 수강해요</p>
        </>
      )}
      <Link
        href={lessonHref(course.id, next)}
        className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-[15px] font-bold text-white no-underline transition-colors hover:bg-brand-strong"
      >
        {quiz ? <ListChecks size={18} /> : <PlayCircle size={18} />}
        {enrolled
          ? percent === 100
            ? '다시 학습하기'
            : '이어서 학습하기'
          : quiz
            ? '문제 풀기 시작'
            : '수강 시작하기'}
      </Link>
      {enrolled && percent < 100 && (
        <p className="m-0 mt-2 truncate text-center text-xs text-sub">
          다음 {quiz ? '세트' : '수업'} · {next.title}
        </p>
      )}
      <ul className="m-0 mt-6 list-none space-y-3 border-t border-line p-0 pt-5">
        {info.map(({ Icon, label, value }) => (
          <li key={label} className="flex items-center gap-2.5 text-sm">
            <Icon size={16} className="text-sub" />
            <span className="text-sub">{label}</span>
            <span className="ml-auto font-semibold">{value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
