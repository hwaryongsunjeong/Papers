import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { courses, findCourse } from '@/data/courses';
import { LessonNav } from '@/components/LessonNav';
import { QuizRunner } from '@/components/QuizRunner';
import { findLesson, lessonsOf, sectionOf } from '@/lib/course';

export function generateStaticParams() {
  return courses.flatMap((course) =>
    lessonsOf(course)
      .filter((l) => l.kind === 'quiz')
      .map((l) => ({ id: course.id, qid: l.id })),
  );
}

type Params = Promise<{ id: string; qid: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id, qid } = await params;
  const course = findCourse(id);
  return { title: (course && findLesson(course, qid)?.title) ?? '퀴즈' };
}

/** 퀴즈 수업 */
export default async function QuizPage({ params }: { params: Params }) {
  const { id, qid } = await params;
  const course = findCourse(id);
  const lesson = course && findLesson(course, qid);
  if (!course || !lesson || lesson.kind !== 'quiz') notFound();
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="mb-6">
        <p className="m-0 text-xs font-semibold text-brand">
          {sectionOf(course, lesson.id)?.title} · 섹션 퀴즈 · 객관식{' '}
          {lesson.questions.length}문항
        </p>
        <h1 className="mt-1 mb-0 text-2xl font-extrabold tracking-tight">
          {lesson.title}
        </h1>
        <p className="mt-2 mb-0 text-sm text-sub">
          모든 문항을 고른 뒤 제출하면 바로 채점하고 해설을 보여 드려요.
        </p>
      </div>
      <QuizRunner key={lesson.id} courseId={course.id} quiz={lesson} />
      <LessonNav course={course} lessonId={lesson.id} />
    </div>
  );
}
