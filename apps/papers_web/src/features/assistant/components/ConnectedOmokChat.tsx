'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, FileText, X } from 'lucide-react';

import { assistantClassNames } from '@/features/assistant/components/assistantStyles';
import { OmokProfileSheet } from '@/features/assistant/components/OmokProfileSheet';
import { OmokThinking } from '@/features/assistant/components/OmokThinking';
import { homeClassNames } from '@/features/home/components/homeStyles';

const thinking = [
  '오목이가 서가를 살펴보고 있어요..',
  '권한과 문서 출처를 확인하는 중이에요..',
  '오목이가 답변을 적고 있어요..',
];

const MAX_HISTORY_TURNS = 10;

type Citation = {
  document_id: string;
  document_version: number;
  title: string;
  snippet: string;
  department_key: 'service' | 'lab' | null;
};

type ChatMessageResponse = {
  answer?: string;
  guardrail_result?: 'passed' | 'blocked';
  blocked?: { reason?: string; message?: string } | null;
  citations?: Citation[];
  error?: { code?: string; message?: string };
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  citations?: Citation[];
  excludedFromHistory?: boolean;
};

function departmentLabel(key: Citation['department_key']): string {
  if (key === 'service') return '서비스팀';
  if (key === 'lab') return 'LAB팀';
  return '문서';
}

export function ConnectedOmokChat({ onClose }: { onClose: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState(0);
  const [profile, setProfile] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    list.current?.scrollTo({
      top: list.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages.length, pending]);

  useEffect(() => {
    if (!pending) return;
    const interval = setInterval(
      () => setPhase((n) => (n + 1) % thinking.length),
      1600,
    );
    return () => clearInterval(interval);
  }, [pending]);

  async function send() {
    const question = draft.trim();
    if (!question || pending) return;

    const history = messages
      .filter((item) => !item.excludedFromHistory)
      .slice(-MAX_HISTORY_TURNS)
      .map((item) => ({ role: item.role, text: item.text }));

    const userMsgId = crypto.randomUUID();
    setDraft('');
    setError('');
    setPhase(0);
    setMessages((current) => [
      ...current,
      { id: userMsgId, role: 'user', text: question },
    ]);
    setPending(true);

    const markUserExcluded = () =>
      setMessages((current) =>
        current.map((item) =>
          item.id === userMsgId ? { ...item, excludedFromHistory: true } : item,
        ),
      );

    try {
      const response = await fetch('/api/omoki/v1/chat/messages', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      });

      const body = (await response
        .json()
        .catch(() => null)) as ChatMessageResponse | null;

      if (response.status === 401) {
        markUserExcluded();
        setError('로그인이 필요해요. 다시 로그인한 뒤 물어봐 주세요.');
        return;
      }
      if (response.status === 429) {
        markUserExcluded();
        setError('요청이 잠시 몰렸어요. 1분 뒤에 다시 물어봐 주세요.');
        return;
      }
      if (
        response.status === 503 ||
        body?.error?.code === 'MODEL_UNAVAILABLE'
      ) {
        markUserExcluded();
        setError(
          'AI 모델이 준비 중이거나 일시적으로 응답할 수 없어요. 잠시 뒤에 다시 시도해 주세요.',
        );
        return;
      }
      if (!response.ok || !body) {
        markUserExcluded();
        setError(
          body?.error?.message ||
            '오목이 서버에 잠시 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요.',
        );
        return;
      }

      const replyText =
        body.answer?.trim() ||
        body.blocked?.message?.trim() ||
        '답변을 만들지 못했어요. 질문을 조금 다르게 물어봐 주세요.';
      const citations = Array.isArray(body.citations) ? body.citations : [];

      const isBlocked = body.guardrail_result === 'blocked';
      setMessages((current) => [
        ...current.map((item) =>
          isBlocked && item.id === userMsgId
            ? { ...item, excludedFromHistory: true }
            : item,
        ),
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: replyText,
          citations,
          excludedFromHistory: isBlocked,
        },
      ]);
    } catch {
      markUserExcluded();
      setError(
        '오목이 서버에 연결할 수 없어요. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className={assistantClassNames('omokPanelChat')}
      onKeyDown={(event) => {
        // 프로필이 열려 있으면 Escape는 프로필만 닫고 패널은 그대로 둔다.
        if (event.key === 'Escape' && profile) {
          event.preventDefault();
          setProfile(false);
        }
      }}
    >
      <div
        className={assistantClassNames('floatingOmokConversation')}
        inert={profile}
      >
        <header>
          <button
            className={assistantClassNames('floatingOmokChatIdentity')}
            onClick={() => setProfile(!profile)}
            aria-label={profile ? '대화로 돌아가기' : '오목이 프로필 보기'}
          >
            <span
              className={assistantClassNames(homeClassNames('omokAvatar'))}
            />
            <span>
              <h2>오목이</h2>
              <small>권한에 맞는 문서를 찾아 답해요</small>
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className={assistantClassNames('omokClose')}
            aria-label="오목이 대화 닫기"
          >
            <X size={18} />
          </button>
        </header>
        <div
          ref={list}
          className={assistantClassNames('floatingOmokMessages')}
          role="log"
          aria-live="polite"
        >
          {!messages.length && (
            <div className={assistantClassNames('floatingOmokWelcome')}>
              <span
                className={assistantClassNames(homeClassNames('omokAvatar'))}
              />
              <h2>
                안녕하세요.
                <br />
                무엇을 도와드릴까요?
              </h2>
              <p>내 권한으로 볼 수 있는 문서를 찾아 근거와 함께 답해 드려요.</p>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={assistantClassNames(
                'floatingOmokMessage ' + message.role,
              )}
            >
              {message.role === 'user' ? (
                <p>{message.text}</p>
              ) : (
                <>
                  <span
                    className={assistantClassNames(
                      homeClassNames('omokAvatar'),
                    )}
                  />
                  <div className="flex min-w-0 flex-col gap-2">
                    <p>{message.text}</p>
                    {message.citations && message.citations.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-1">
                        {message.citations.map((citation) => (
                          <div
                            key={`${citation.document_id}:${citation.document_version}`}
                            className="rounded-lg border border-black/10 bg-white/80 px-2.5 py-2 text-xs text-zinc-700"
                          >
                            <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                              <FileText size={13} className="shrink-0" />
                              <span className="truncate">{citation.title}</span>
                              <span className="ml-auto shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600">
                                {departmentLabel(citation.department_key)}
                              </span>
                            </div>
                            {citation.snippet && (
                              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-zinc-600">
                                {citation.snippet}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
          {pending && <OmokThinking message={thinking[phase]} />}
        </div>
        {error && (
          <p role="alert" className="px-4 py-2 text-xs text-red-600">
            {error}
          </p>
        )}
        <footer>
          <div className={assistantClassNames('floatingOmokComposer')}>
            <textarea
              ref={composer}
              aria-label="오목이에게 메시지"
              placeholder="궁금한 문서를 물어보세요"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <button
              type="button"
              aria-label="메시지 전송"
              disabled={!draft.trim() || pending}
              onClick={() => void send()}
            >
              <ArrowUp size={17} />
            </button>
          </div>
        </footer>
      </div>
      {profile && (
        <OmokProfileSheet
          onClose={() => setProfile(false)}
          onAsk={setDraft}
          composerRef={composer}
        />
      )}
    </div>
  );
}
