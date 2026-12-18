'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import { useProduct } from '@/providers/ProductProvider';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { useStored } from '@/features/workspace/hooks/useStored';
import { OmokProfileSheet } from '@/features/assistant/components/OmokProfileSheet';
import { OmokThinking } from '@/features/assistant/components/OmokThinking';
const thinking = [
  '오목이가 답변을 적고 있어요..',
  '오목이가 몸에 묻은 물을 말리는 중',
  '오목이가 서가를 살펴보고 있어요..',
];
type Message = { id: string; role: 'user' | 'assistant'; text: string };
function PreviewOmokChat({
  onClose,
  space,
}: {
  onClose: () => void;
  space: string;
}) {
  const [messages, saveMessages] = useStored<Message[]>('chat/' + space, []);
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
    const timer = setTimeout(() => {
      const saved = saveMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          text: '어떤 문서를 찾고 계신지 알려주셔서 고마워요! 문서 제목, 작성자, 기억나는 내용을 함께 알려주시면 더 정확하게 찾을 수 있어요.\n\n지금은 화면 미리보기라 실제 문서 검색은 아직 연결되지 않았어요.',
        },
      ]);
      if (!saved) setError('대화를 저장하지 못했어요. 다시 시도해 주세요.');
      setPending(false);
    }, 5000);
    return () => {
      clearInterval(interval);
      clearTimeout(timer);
    };
    // A pending response belongs to this mounted space, not a newly opened one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);
  function send() {
    if (!draft.trim() || pending) return;
    if (
      !saveMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: 'user', text: draft.trim() },
      ])
    ) {
      setError('대화를 저장하지 못했어요.');
      return;
    }
    setDraft('');
    setError('');
    setPhase(0);
    setPending(true);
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
              <small>문서를 찾아주는 작은 동료</small>
            </span>
          </button>
          <button type="button" onClick={onClose} aria-label="오목이 대화 닫기">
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
              <p>찾고 싶은 문서나 궁금한 내용을 물어보세요.</p>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={assistantClassNames(
                'floatingOmokMessage ' + message.role,
              )}
            >
              {message.role === 'assistant' && (
                <span
                  className={assistantClassNames(homeClassNames('omokAvatar'))}
                />
              )}
              <p>{message.text}</p>
            </div>
          ))}
          {pending && <OmokThinking message={thinking[phase]} />}
        </div>
        {error && <p role="alert">{error}</p>}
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
                  send();
                }
              }}
            />
            <button
              aria-label="메시지 전송"
              disabled={!draft.trim() || pending}
              onClick={send}
            >
              <ArrowUp size={18} />
            </button>
          </div>
          <small>Enter 전송 · Shift+Enter 줄바꿈</small>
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

import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { ConnectedOmokChat } from './ConnectedOmokChat';
export function OmokChat(props: React.ComponentProps<typeof PreviewOmokChat>) {
  const product = useProduct();
  const identity = useAuthenticatedIdentity();
  return product || identity ? (
    <ConnectedOmokChat {...props} />
  ) : (
    <PreviewOmokChat {...props} />
  );
}
