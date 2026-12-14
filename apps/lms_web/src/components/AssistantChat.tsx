'use client';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Dog, SendHorizontal } from 'lucide-react';
import type { Course } from '@/data/types';
import { cn } from '@/lib/cn';
import {
  ASSISTANT_NAME,
  greeting,
  replyTo,
  suggestions,
} from '@/lib/assistant';

type Message = { id: number; role: 'user' | 'assistant'; text: string };

const MAX_LENGTH = 500;
// DEFAULT: 연습용 답변이 바로 나오면 대화처럼 느껴지지 않아 잠깐 기다렸다가 보여 준다.
const REPLY_DELAY_MS = 600;

/**
 * 바둑이 얼굴. DEFAULT: 기획서 v8의 바둑이 일러스트(public/mascots/badugi.png)가 아직
 * 저장소에 없어 크림색 원 안의 강아지 아이콘으로 대신한다.
 */
export function AssistantAvatar({ size = 32 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-[#f1ece3] text-[#7a4b2a] ring-1 ring-[#e3d8c6]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <Dog size={Math.round(size * 0.58)} strokeWidth={1.8} />
    </span>
  );
}

/** 바둑이와 대화하는 패널. 지금 보는 수업에 맞춰 인사·추천 질문·답변을 바꾼다. */
export function AssistantChat({
  course,
  lessonId,
}: {
  course: Course;
  lessonId?: string;
}) {
  const hello = (id: number): Message => ({
    id,
    role: 'assistant',
    text: greeting(course, lessonId),
  });
  const [messages, setMessages] = useState<Message[]>(() => [hello(0)]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [seenLesson, setSeenLesson] = useState(lessonId);
  const listRef = useRef<HTMLOListElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // 다른 수업으로 가면 대화는 남기고 새 수업 인사를 덧붙인다(아직 묻지 않았으면 인사만 바꾼다).
  if (seenLesson !== lessonId) {
    setSeenLesson(lessonId);
    setMessages((prev) =>
      prev.length > 1 ? [...prev, hello(prev.length)] : [hello(0)],
    );
  }

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, thinking]);

  function ask(question: string) {
    const text = question.trim().slice(0, MAX_LENGTH);
    if (!text || thinking) return;
    setMessages((prev) => [...prev, { id: prev.length, role: 'user', text }]);
    setDraft('');
    setThinking(true);
    timer.current = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: prev.length,
          role: 'assistant',
          text: replyTo(text, course, lessonId),
        },
      ]);
      setThinking(false);
    }, REPLY_DELAY_MS);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    ask(draft);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center gap-3 border-b border-line px-5 py-3.5">
        <AssistantAvatar size={36} />
        <div className="min-w-0">
          <p className="m-0 text-sm font-bold">{ASSISTANT_NAME}</p>
          <p className="m-0 text-xs text-sub">학습 도우미 · 연습용 답변</p>
        </div>
      </div>

      <ol
        ref={listRef}
        aria-label={`${ASSISTANT_NAME}와 나눈 대화`}
        aria-live="polite"
        className="relative m-0 min-h-0 flex-1 list-none space-y-3 overflow-y-auto bg-surface/60 p-4"
      >
        {messages.map((message) => (
          <Bubble key={message.id} role={message.role}>
            {message.text}
          </Bubble>
        ))}
        {thinking && (
          <Bubble role="assistant">
            <span className="inline-flex items-center gap-1" role="status">
              <span className="sr-only">{ASSISTANT_NAME}가 답을 쓰는 중</span>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-1.5 animate-pulse rounded-full bg-sub"
                  style={{ animationDelay: `${i * 150}ms` }}
                  aria-hidden
                />
              ))}
            </span>
          </Bubble>
        )}
      </ol>

      <div className="shrink-0 border-t border-line bg-white p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {suggestions(course, lessonId).map((text) => (
            <button
              key={text}
              type="button"
              disabled={thinking}
              onClick={() => ask(text)}
              className="rounded-full border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-brand/40 hover:text-brand disabled:opacity-50"
            >
              {text}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="flex items-end gap-2">
          <label htmlFor="assistant-input" className="sr-only">
            {ASSISTANT_NAME}에게 질문
          </label>
          <textarea
            id="assistant-input"
            rows={1}
            value={draft}
            maxLength={MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === 'Enter' &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                ask(draft);
              }
            }}
            placeholder={`${ASSISTANT_NAME}에게 물어보기`}
            className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-sm leading-5 outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={!draft.trim() || thinking}
            aria-label="보내기"
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white transition-colors hover:bg-brand-strong disabled:bg-line disabled:text-sub"
          >
            <SendHorizontal size={17} />
          </button>
        </form>
        <p className="m-0 mt-2 text-[11px] text-sub">
          대화는 저장되지 않아요. 페이지를 새로 열면 사라져요.
        </p>
      </div>
    </div>
  );
}

function Bubble({
  role,
  children,
}: {
  role: Message['role'];
  children: ReactNode;
}) {
  const mine = role === 'user';
  return (
    <li className={cn('flex gap-2', mine && 'justify-end')}>
      {!mine && <AssistantAvatar size={28} />}
      <p
        className={cn(
          'm-0 max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-6 whitespace-pre-wrap',
          mine
            ? 'rounded-br-md bg-brand text-white'
            : 'rounded-tl-md border border-line bg-white text-ink',
        )}
      >
        {mine && <span className="sr-only">나: </span>}
        {children}
      </p>
    </li>
  );
}
