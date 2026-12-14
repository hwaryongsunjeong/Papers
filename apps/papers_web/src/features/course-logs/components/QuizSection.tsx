'use client';
import { useState } from 'react';
import { ChevronDown, PlayCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CourseLog } from '../types';
import {
  quizStats,
  thresholds,
  timeLabel,
  type QuizStat,
} from '../utils/analysis';
import { Panel, SectionTitle, tone } from './parts';

const isHard = (item: QuizStat) => item.correct < thresholds.hardItem;
const isMisread = (item: QuizStat) =>
  item.topWrongShare >= thresholds.misconception &&
  item.correct < thresholds.misconceptionMaxCorrect;

/** 퀴즈: 문항별 정답률과 보기별 선택 비율 */
export function QuizSection({
  course,
  onConcept,
}: {
  course: CourseLog;
  onConcept: (lessonId: string) => void;
}) {
  const stats = quizStats(course.quiz);
  const flagged = stats.filter((i) => isHard(i) || isMisread(i));
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(flagged.map((i) => `${i.quizId}-${i.no}`)),
  );
  const quizzes = course.quizCourse.quizzes;
  const toggle = (key: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <section id="quiz" aria-labelledby="quiz-title" className="scroll-mt-20">
      <SectionTitle
        id="quiz-title"
        title="퀴즈"
        meta={course.quizCourse.title}
        action={
          flagged.length > 0 && (
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold"
              style={{ background: tone.badSoft, color: tone.bad }}
            >
              확인 필요 {flagged.length}문항
            </span>
          )
        }
      />
      <div className="grid items-start gap-4 @min-[960px]/analysis:grid-cols-2">
        {quizzes.map((quiz) => (
          <Panel key={quiz.id} className="p-0">
            <div className="flex items-center justify-between gap-2 border-b border-border/60 px-5 py-3">
              <h3 className="m-0 text-sm font-semibold">
                {quiz.short} · {quiz.title}
              </h3>
              <span className="text-xs text-muted-foreground">
                제출 {quiz.finished}명
              </span>
            </div>
            <ul className="m-0 list-none p-0">
              {stats
                .filter((item) => item.quizId === quiz.id)
                .map((item) => {
                  const key = `${item.quizId}-${item.no}`;
                  const expanded = open.has(key);
                  const hard = isHard(item);
                  const misread = isMisread(item);
                  const color = hard
                    ? tone.bad
                    : item.correct < 60
                      ? tone.warn
                      : tone.good;
                  return (
                    <li
                      key={key}
                      className="border-b border-border/50 last:border-0"
                    >
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`${key}-detail`}
                        onClick={() => toggle(key)}
                        className="grid w-full grid-cols-[28px_minmax(0,1fr)_minmax(76px,140px)_16px] items-center gap-3 px-5 py-2.5 text-left hover:bg-[#fafafb]"
                      >
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                          {item.no}번
                        </span>
                        <span className="min-w-0">
                          <span className="line-clamp-2 block text-sm">
                            {item.prompt}
                          </span>
                          {(hard || misread) && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {hard && <Flag>어려운 문항</Flag>}
                              {misread && <Flag>오답 쏠림</Flag>}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f0f0f3]">
                            <span
                              className="block h-full rounded-full"
                              style={{
                                width: `${item.correct}%`,
                                background: color,
                              }}
                            />
                          </span>
                          <span
                            className="w-9 text-right text-sm font-semibold tabular-nums"
                            style={{ color }}
                          >
                            {item.correct}%
                          </span>
                        </span>
                        <ChevronDown
                          size={15}
                          className={cn(
                            'text-muted-foreground transition-transform',
                            expanded && 'rotate-180',
                          )}
                        />
                      </button>
                      {expanded && (
                        <div
                          id={`${key}-detail`}
                          className="px-5 pb-4 pl-[60px]"
                        >
                          <ChoiceBars item={item} />
                          <button
                            type="button"
                            onClick={() => onConcept(item.concept.lessonId)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-[#f3f3f6] px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-[#ebebef]"
                          >
                            <PlayCircle size={13} />
                            {
                              course.lessons.find(
                                (l) => l.id === item.concept.lessonId,
                              )?.short
                            }{' '}
                            {timeLabel(item.concept.at)} · {item.concept.label}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          </Panel>
        ))}
      </div>
    </section>
  );
}

function Flag({ children }: { children: string }) {
  return (
    <span
      className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
      style={{ background: tone.badSoft, color: tone.bad }}
    >
      {children}
    </span>
  );
}

function ChoiceBars({ item }: { item: QuizStat }) {
  return (
    <ol
      className="m-0 grid list-none gap-1.5 p-0"
      aria-label="보기별 선택 비율"
    >
      {item.choices.map((choice, i) => {
        const share = item.total
          ? Math.round((item.picks[i] / item.total) * 100)
          : 0;
        const correct = i === item.answer;
        const top = i === item.topWrong && isMisread(item);
        return (
          <li
            key={choice}
            className="grid grid-cols-[minmax(0,1fr)_minmax(80px,1.2fr)_40px] items-center gap-2 text-xs"
          >
            <span className={cn('truncate', correct && 'font-semibold')}>
              {i + 1}. {choice}
              {correct && <span style={{ color: tone.good }}> · 정답</span>}
              {top && (
                <span style={{ color: tone.bad }}> · 가장 많은 오답</span>
              )}
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-[#f0f0f3]">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${share}%`,
                  background: correct ? tone.good : top ? tone.bad : '#c9c9d1',
                }}
              />
            </span>
            <span className="text-right tabular-nums text-muted-foreground">
              {share}%
            </span>
          </li>
        );
      })}
    </ol>
  );
}
