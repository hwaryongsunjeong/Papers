'use client';
import { Motion } from './Motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type KeyboardEvent } from 'react';
import {
  CheckCircle2,
  FileQuestion,
  ListOrdered,
  PlayCircle,
} from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';
import { clock, courseProgress, lessonHref, lessonsOf } from '@/lib/course';
import { ASSISTANT_NAME } from '@/lib/assistant';
import { useCompleted } from '@/lib/progress';
import { AssistantAvatar, AssistantChat } from './AssistantChat';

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
        학습 진도 <strong className="text-brand">{percent}%</strong> ·{' '}
        {done.length}/{lessonsOf(course).length}
      </span>
    </div>
  );
}

type Tab = 'curriculum' | 'assistant';
const tabs: { key: Tab; label: string }[] = [
  { key: 'curriculum', label: '커리큘럼' },
  { key: 'assistant', label: ASSISTANT_NAME },
];

/**
 * 학습 화면 오른쪽 칸: 커리큘럼과 바둑이 대화를 탭으로 바꿔 본다.
 * 두 패널을 모두 그려 두고 숨기기만 해서, 탭을 바꾸거나 다른 수업으로 가도 대화가 남는다.
 */
export function LearnSidebar({ course }: { course: Course }) {
  const pathname = usePathname();
  const progress = useCompleted();
  const done = progress.completed(course.id);
  const [tab, setTab] = useState<Tab>('curriculum');
  const lessonId = pathname.match(/\/(?:videos|quizzes)\/([^/]+)$/)?.[1];

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = tab === 'curriculum' ? 'assistant' : 'curriculum';
    setTab(next);
    document.getElementById(`learn-tab-${next}`)?.focus();
  }

  return (
    <Motion
      scene={tab}
      className="flex min-w-0 flex-col lg:sticky lg:top-14 lg:h-[calc(100dvh-56px)]"
    >
      <aside
        id="tools"
        className="flex h-full min-h-0 scroll-mt-16 flex-col border-t border-line bg-white lg:sticky lg:top-14 lg:h-[calc(100dvh-56px)] lg:border-t-0 lg:border-l"
      >
        <div
          role="tablist"
          aria-label="학습 도구"
          onKeyDown={onKeyDown}
          className="flex shrink-0 border-b border-line"
        >
          {tabs.map(({ key, label }) => {
            const selected = tab === key;
            return (
              <button
                key={key}
                id={`learn-tab-${key}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`learn-panel-${key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(key)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-2 border-b-2 px-3 py-4 text-sm font-semibold transition-colors',
                  selected
                    ? 'border-brand text-brand'
                    : 'border-transparent text-sub hover:bg-surface hover:text-ink',
                )}
              >
                {key === 'curriculum' ? (
                  <ListOrdered size={16} aria-hidden />
                ) : (
                  <AssistantAvatar size={26} />
                )}
                {label}
              </button>
            );
          })}
        </div>

        <div
          id="learn-panel-curriculum"
          role="tabpanel"
          aria-labelledby="learn-tab-curriculum"
          hidden={tab !== 'curriculum'}
          className="relative min-h-0 flex-1 lg:overflow-y-auto"
        >
          <div data-motion="" className="border-b border-line px-5 py-4">
            <p className="m-0 text-xs font-semibold text-sub">
              전체 수업 {lessonsOf(course).length}개 · 완료 {done.length}개
            </p>
            <p className="m-0 mt-1 line-clamp-2 text-sm font-bold">
              {course.title}
            </p>
          </div>
          {course.sections.map((section) => (
            <details
              key={section.id + String(lessonId)}
              open={section.lessons.some((l) => l.id === lessonId)}
            >
              <summary className="cursor-pointer border-b border-line bg-surface px-5 py-4 text-sm font-bold">
                {section.title}
              </summary>
              <ol className="m-0 list-none p-0">
                {section.lessons.map((lesson) => {
                  const href = lessonHref(course.id, lesson);
                  const current = pathname === href;
                  const complete = done.includes(lesson.id);
                  const Icon =
                    lesson.kind === 'video' ? PlayCircle : FileQuestion;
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
                          <span className="mt-1 block text-xs text-sub tabular-nums">
                            {lesson.kind === 'video'
                              ? clock(lesson.seconds)
                              : `객관식 ${lesson.questionCount ?? lesson.questions.length}문항`}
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
            </details>
          ))}
        </div>

        <div
          id="learn-panel-assistant"
          role="tabpanel"
          aria-labelledby="learn-tab-assistant"
          hidden={tab !== 'assistant'}
          className="h-[560px] min-h-0 lg:h-auto lg:flex-1"
        >
          <AssistantChat course={course} lessonId={lessonId} />
        </div>
      </aside>
    </Motion>
  );
}
