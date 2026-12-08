'use client';
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';
import { useProduct } from '@/features/workspace/model/ProductProvider';
import { useEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Search, X } from 'lucide-react';
import { useStored } from '@/features/workspace/model/useStored';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui';
import { OmokProfileSheet } from '@/features/assistant/components/OmokProfileSheet';
import { OmokThinking } from '@/features/assistant/components/OmokThinking';
const thinking = [
  '오목이가 답변을 적고 있어요..',
  '오목이가 몸에 묻은 물을 말리는 중',
  '오목이가 서가를 살펴보고 있어요..',
];
type Message = { id: string; role: 'user' | 'assistant'; text: string };
function PreviewOmokChat({
  open,
  onClose,
  space,
}: {
  open: boolean;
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
    <Dialog
      modal={false}
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent
        className={assistantClassNames("floatingOmokChat")}
        showOverlay={false}
        showCloseButton={false}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (profile) {
            event.preventDefault();
            setProfile(false);
          }
        }}
        aria-describedby={undefined}
      >
        <div className={assistantClassNames("floatingOmokConversation")} inert={profile}>
          <header>
            <button
              className={assistantClassNames("floatingOmokChatIdentity")}
              onClick={() => setProfile(!profile)}
              aria-label={profile ? '대화로 돌아가기' : '오목이 프로필 보기'}
            >
              <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
              <span>
                <DialogTitle>오목이</DialogTitle>
                <small>문서를 찾아주는 작은 동료</small>
              </span>
            </button>
            <button onClick={onClose} aria-label="오목이 대화 닫기">
              <X size={18} />
            </button>
          </header>
          <div
            ref={list}
            className={assistantClassNames("floatingOmokMessages")}
            role="log"
            aria-live="polite"
          >
            {!messages.length && (
              <div className={assistantClassNames("floatingOmokWelcome")}>
                <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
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
                className={assistantClassNames('floatingOmokMessage ' + message.role)}
              >
                {message.role === 'assistant' && (
                  <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
                )}
                <p>{message.text}</p>
              </div>
            ))}
            {pending && <OmokThinking message={thinking[phase]} />}
          </div>
          {error && <p role="alert">{error}</p>}
          <footer>
            <div className={assistantClassNames("floatingOmokComposer")}>
              <textarea
                aria-label="오목이에게 메시지"
                placeholder="궁금한 문서를 물어보세요!"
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
        {profile && <OmokProfileSheet onClose={() => setProfile(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ConnectedOmokChat({
  open,
  onClose,
}: React.ComponentProps<typeof PreviewOmokChat>) {
  const [profile, setProfile] = useState(false);
  return (
    <Dialog
      modal={false}
      open={open}
      onOpenChange={(value) => !value && onClose()}
    >
      <DialogContent
        className={assistantClassNames("floatingOmokChat")}
        showOverlay={false}
        showCloseButton={false}
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (profile) {
            e.preventDefault();
            setProfile(false);
          }
        }}
      >
        <div className={assistantClassNames("floatingOmokConversation")} inert={profile}>
          <header>
            <button
              className={assistantClassNames("floatingOmokChatIdentity")}
              onClick={() => setProfile(true)}
              aria-label="오목이 프로필 보기"
            >
              <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
              <span>
                <DialogTitle>오목이</DialogTitle>
                <small>문서와 동료를 연결하는 작은 도우미</small>
              </span>
            </button>
            <button
              className={assistantClassNames("omokClose")}
              onClick={onClose}
              aria-label="오목이 대화 닫기"
            >
              <X size={18} />
            </button>
          </header>
          <div className={assistantClassNames("floatingOmokMessages omokConnectedBody")}>
            <div className={assistantClassNames("omokConnectedWelcome")}>
              <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
              <span className={assistantClassNames("omokServiceBadge")}>AI 답변 준비 중</span>
              <h2>
                필요한 문서부터
                <br />
                함께 찾아볼까요?
              </h2>
              <p>
                오목이의 AI 답변은 아직 연결되지 않았어요.
                <br />
                지금은 통합 검색으로 문서를 찾을 수 있어요.
              </p>
            </div>
            <Link className={assistantClassNames("omokSearchAction")} href="/search" onClick={onClose}>
              <span className={assistantClassNames("omokSearchIcon")}>
                <Search size={20} />
              </span>
              <span>
                <strong>문서 검색하기</strong>
                <small>제목이나 기억나는 내용으로 찾아보세요</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
            <div className={assistantClassNames("omokSearchTips")}>
              <strong>이렇게 검색해 보세요</strong>
              <p>
                문서 제목의 일부나 업무 키워드를 입력하고, 부서와 문서 상태로
                범위를 좁혀보세요.
              </p>
              <p>내 계정에 허용된 문서와 정보만 표시돼요.</p>
            </div>
          </div>
          <footer className={assistantClassNames("omokConnectedFooter")}>
            <span className={assistantClassNames("omokServiceDot")} />
            AI 답변 연결 전에는 질문을 전송하지 않아요.
          </footer>
        </div>
        {profile && <OmokProfileSheet onClose={() => setProfile(false)} />}
      </DialogContent>
    </Dialog>
  );
}
export function OmokChat(props: React.ComponentProps<typeof PreviewOmokChat>) {
  const product = useProduct();
  return product ? (
    <ConnectedOmokChat {...props} />
  ) : (
    <PreviewOmokChat {...props} />
  );
}
