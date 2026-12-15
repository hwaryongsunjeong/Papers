import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FileText } from 'lucide-react';
import { courses, findCourse } from '@/data/courses';
import { LessonNav } from '@/components/LessonNav';
import { VideoPlayer } from '@/components/VideoPlayer';
import { themes } from '@/components/CourseThumb';
import { findLesson, lessonsOf, sectionOf } from '@/lib/course';

export function generateStaticParams() {
  return courses.flatMap((course) =>
    lessonsOf(course)
      .filter((l) => l.kind === 'video')
      .map((l) => ({ id: course.id, vid: l.id })),
  );
}

type Params = Promise<{ id: string; vid: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id, vid } = await params;
  const course = findCourse(id);
  return { title: (course && findLesson(course, vid)?.title) ?? '수업' };
}

/** 영상 수업 */
export default async function VideoPage({ params }: { params: Params }) {
  const { id, vid } = await params;
  const course = findCourse(id);
  const lesson = course && findLesson(course, vid);
  if (!course || !lesson || lesson.kind !== 'video') notFound();
  return (
    <div className="mx-auto max-w-[960px]">
      <VideoPlayer
        courseId={course.id}
        lesson={lesson}
        tone={themes[course.theme]}
      />
      <div className="mt-6">
        <p className="m-0 text-xs font-semibold text-brand">
          {sectionOf(course, lesson.id)?.title} · 수업 영상
        </p>
        <h1 className="mt-1 mb-0 text-2xl font-extrabold tracking-tight">
          {lesson.title}
        </h1>
        <p className="mt-3 mb-0 text-[15px] leading-7 text-[#3a3d4d]">
          {lesson.summary}
        </p>
      </div>
      <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
        <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
          <FileText size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-semibold">수업 노트</p>
          <p className="m-0 text-xs text-sub">
            영상의 핵심 개념을 한 장으로 정리했어요. (시연용 · 다운로드 준비 중)
          </p>
        </div>
      </div>
      <LessonNav course={course} lessonId={lesson.id} />
    </div>
  );
}
