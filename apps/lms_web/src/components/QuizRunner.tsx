'use client';
import { useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type { QuizLesson } from '@/data/types';
import { cn } from '@/lib/cn';
import { gradeQuiz } from '@/lib/course';
import { useCompleted } from '@/lib/progress';

/** 객관식 퀴즈: 한 문항씩 풀고 제출하면 점수와 해설을 보여 준다. */
export function QuizRunner({
  courseId,
  quiz,
}: {
  courseId: string;
  quiz: QuizLesson;
}) {
  const progress = useCompleted();
  const total = quiz.questions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array(total).fill(null),
  );
  const [index, setIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const result = gradeQuiz(quiz.questions, answers);
  const answered = answers.filter((a) => a !== null).length;
  const question = quiz.questions[index];

  function submit() {
    setSubmitted(true);
    progress.markComplete(courseId, quiz.id);
  }
  function retry() {
    setAnswers(Array(total).fill(null));
    setIndex(0);
    setSubmitted(false);
  }

  if (submitted)
    return (
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-white p-8 text-center sm:flex-row sm:text-left">
          <div
            className="grid size-28 shrink-0 place-items-center rounded-full"
            style={{
              background: `conic-gradient(var(--color-brand) ${result.score * 3.6}deg, var(--color-surface) 0)`,
            }}
          >
            <span className="grid size-22 place-items-center rounded-full bg-white">
              <span>
                <strong className="block text-3xl font-extrabold">
                  {result.score}
                </strong>
                <span className="text-xs text-sub">점</span>
              </span>
            </span>
          </div>
          <div className="sm:ml-4">
            <p className="m-0 text-xs font-semibold text-brand">채점 완료</p>
            <h2 className="mt-1 mb-0 text-xl font-extrabold">
              {result.score === 100
                ? '완벽해요! 모든 문제를 맞혔어요'
                : result.score >= 60
                  ? '잘했어요! 틀린 문제만 다시 볼까요?'
                  : '조금만 더 힘내요! 해설을 읽고 다시 풀어 봐요'}
            </h2>
            <p className="mt-2 mb-0 text-sm text-sub">
              {total}문항 중 {result.correct}문항을 맞혔어요.
            </p>
          </div>
          <button
            type="button"
            onClick={retry}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:bg-surface sm:ml-auto"
          >
            <RotateCcw size={15} />
            다시 풀기
          </button>
        </div>
        <ol className="m-0 list-none space-y-3 p-0">
          {quiz.questions.map((q, i) => {
            const correct = answers[i] === q.answer;
            return (
              <li
                key={q.id}
                className="rounded-2xl border border-line bg-white p-5"
              >
                <p className="m-0 flex items-start gap-2 text-[15px] font-semibold">
                  {correct ? (
                    <CheckCircle2
                      size={19}
                      className="mt-0.5 shrink-0 text-good"
                      aria-label="정답"
                    />
                  ) : (
                    <XCircle
                      size={19}
                      className="mt-0.5 shrink-0 text-bad"
                      aria-label="오답"
                    />
                  )}
                  <span>
                    {i + 1}. {q.prompt}
                  </span>
                </p>
                <p className="m-0 mt-2 pl-7 text-sm">
                  <span className="text-sub">정답 </span>
                  <strong>{q.choices[q.answer]}</strong>
                  {!correct && (
                    <span className="text-sub">
                      {' '}
                      · 내 답{' '}
                      {answers[i] === null
                        ? '선택 안 함'
                        : q.choices[answers[i]!]}
                    </span>
                  )}
                </p>
                <p className="m-0 mt-2 rounded-xl bg-surface px-4 py-3 pl-7 text-sm leading-6 text-[#3a3d4d]">
                  {q.explanation}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    );

  return (
    <div className="rounded-2xl border border-line bg-white p-6 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold text-brand">
          문제 {index + 1}{' '}
          <span className="font-medium text-sub">/ {total}</span>
        </span>
        <div className="flex gap-1.5" aria-hidden>
          {quiz.questions.map((q, i) => (
            <span
              key={q.id}
              className={cn(
                'h-1.5 w-8 rounded-full',
                i === index
                  ? 'bg-brand'
                  : answers[i] !== null
                    ? 'bg-brand/40'
                    : 'bg-line',
              )}
            />
          ))}
        </div>
      </div>
      <h2 className="mt-5 mb-0 text-xl leading-8 font-bold">
        {question.prompt}
      </h2>
      <div
        role="radiogroup"
        aria-label={`문제 ${index + 1} 보기`}
        className="mt-6 grid gap-2.5"
      >
        {question.choices.map((choice, c) => {
          const selected = answers[index] === c;
          return (
            <button
              key={choice}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() =>
                setAnswers((current) =>
                  current.map((a, i) => (i === index ? c : a)),
                )
              }
              className={cn(
                'flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] transition-colors',
                selected
                  ? 'border-brand bg-brand-soft font-semibold text-brand'
                  : 'border-line hover:border-brand/40 hover:bg-surface',
              )}
            >
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold',
                  selected
                    ? 'border-brand bg-brand text-white'
                    : 'border-line text-sub',
                )}
              >
                {c + 1}
              </span>
              {choice}
            </button>
          );
        })}
      </div>
      <div className="mt-8 flex items-center gap-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => i - 1)}
          className="inline-flex items-center gap-1 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold disabled:opacity-40"
        >
          <ChevronLeft size={16} />
          이전
        </button>
        <span className="text-xs text-sub">
          {answered}/{total} 문항 선택
        </span>
        {index < total - 1 ? (
          <button
            type="button"
            onClick={() => setIndex((i) => i + 1)}
            className="ml-auto inline-flex items-center gap-1 rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-white"
          >
            다음
            <ChevronRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={answered < total}
            className="ml-auto rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-strong disabled:bg-line disabled:text-sub"
          >
            {answered < total
              ? `${total - answered}문항 남았어요`
              : '제출하고 채점하기'}
          </button>
        )}
      </div>
    </div>
  );
}
