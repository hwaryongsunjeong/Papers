'use client';
import { Motion } from './Motion';
import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  LmsLearningContent,
  LmsQuizResult,
  LmsQuizSubmit,
} from '@papers/schemas';
import { useLearner } from './LearnerProvider';
import { eventBase, recordEvent, submitQuiz } from '@/lib/learning';
import { cn } from '@/lib/cn';

/** 객관식 퀴즈: 한 문항씩 풀고 제출하면 점수와 해설을 보여 준다. */
export function QuizRunner({
  quiz,
}: {
  courseId: string;
  quiz: LmsLearningContent;
}) {
  const { selected } = useLearner();
  const [result, setResult] = useState<LmsQuizResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const pending = useRef<LmsQuizSubmit | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (selected && !started.current) {
      started.current = true;
      recordEvent({
        ...eventBase(selected.user_id, quiz.content_id),
        event_name: 'quiz_start',
      });
    }
  }, [selected, quiz.content_id]);
  const total = quiz.questions.length;
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    Array(total).fill(null),
  );
  const [index, setIndex] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const answered = answers.filter((a) => a !== null).length;
  const question = quiz.questions[index];

  async function submit() {
    if (!selected || saving) return;
    pending.current ??= {
      ...eventBase(selected.user_id, quiz.content_id),
      answers: quiz.questions.map((q, i) => ({
        question_id: q.question_id,
        choice_index: answers[i]!,
      })),
    };
    setSaving(true);
    setError(false);
    try {
      setResult(await submitQuiz(pending.current));
      setSubmitted(true);
      window.dispatchEvent(new Event('lms-learning-saved'));
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  function retry() {
    setAnswers(Array(total).fill(null));
    setIndex(0);
    setSubmitted(false);
    pending.current = null;
    setResult(null);
    setError(false);
    if (selected)
      recordEvent({
        ...eventBase(selected.user_id, quiz.content_id),
        event_name: 'quiz_retry',
      });
  }

  if (submitted && result)
    return (
      <Motion scene="result" className="space-y-6">
        <div
          data-motion=""
          className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-white p-8 text-center sm:flex-row sm:text-left"
        >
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
            const graded = result.questions.find(
              (r) => r.question_id === q.question_id,
            )!;
            const correct = graded.correct;
            return (
              <li
                key={q.question_id}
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
                  <strong>
                    {
                      q.choices.find(
                        (c) => c.choice_index === graded.correct_choice_index,
                      )?.text
                    }
                  </strong>
                  {!correct && (
                    <span className="text-sub">
                      {' '}
                      · 내 답{' '}
                      {answers[i] === null
                        ? '선택 안 함'
                        : q.choices.find((c) => c.choice_index === answers[i])
                            ?.text}
                    </span>
                  )}
                </p>
                <p className="m-0 mt-2 rounded-xl bg-surface px-4 py-3 pl-7 text-sm leading-6 text-[#3a3d4d]">
                  {graded.explanation}
                </p>
              </li>
            );
          })}
        </ol>
      </Motion>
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
              key={q.question_id}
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
      <Motion scene={String(index)}>
        <h2 data-motion="" className="mt-5 mb-0 text-xl leading-8 font-bold">
          {question.prompt}
        </h2>
        <div
          role="radiogroup"
          aria-label={`문제 ${index + 1} 보기`}
          className="mt-6 grid gap-2.5"
        >
          {question.choices.map((choice) => {
            const c = choice.choice_index;
            const selected = answers[index] === c;
            return (
              <button
                key={c}
                data-motion=""
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={saving || error}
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
                {choice.text}
              </button>
            );
          })}
        </div>
      </Motion>
      {error && (
        <p role="alert" className="mt-4 text-sm text-bad">
          제출 결과를 확인하지 못했습니다. 선택한 답은 유지됩니다. 제출 버튼으로
          같은 응시를 다시 확인해 주세요.
        </p>
      )}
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
            disabled={answered < total || saving}
            className="ml-auto rounded-xl bg-brand px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-strong disabled:bg-line disabled:text-sub"
          >
            {saving
              ? '저장하고 채점하는 중…'
              : answered < total
                ? `${total - answered}문항 남았어요`
                : '제출하고 채점하기'}
          </button>
        )}
      </div>
    </div>
  );
}
