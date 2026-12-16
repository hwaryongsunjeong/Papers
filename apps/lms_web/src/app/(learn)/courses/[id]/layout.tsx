import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { findCourse } from '@/data/courses';
import { LearningSession } from '@/components/LearningSession';
import { LearnerPicker } from '@/components/LearnerPicker';
import { Brand } from '@/components/Brand';
import { LearnProgress, LearnSidebar } from '@/components/LearnSidebar';

/** 학습 화면: 상단 바 + 본문 + 오른쪽 커리큘럼 */
export default async function LearnLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  const course = findCourse((await params).id);
  if (!course) notFound();
  return (
    <LearningSession>
      <div className="flex min-h-dvh flex-col bg-surface">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-line bg-white px-4">
          <Brand className="hidden sm:flex" />
          <span className="hidden h-5 w-px bg-line sm:block" />
          <Link
            href={`/courses/${course.id}`}
            className="flex min-w-0 items-center gap-1 text-sm font-semibold text-ink no-underline"
          >
            <ChevronLeft size={18} className="shrink-0" />
            <span className="truncate">{course.title}</span>
          </Link>
          <LearnProgress course={course} />
          <LearnerPicker />
        </header>
        <div className="grid flex-1 lg:grid-cols-[minmax(0,1fr)_360px]">
          <main className="min-w-0 px-4 py-6 sm:px-8">{children}</main>
          <LearnSidebar course={course} />
        </div>
      </div>
    </LearningSession>
  );
}
