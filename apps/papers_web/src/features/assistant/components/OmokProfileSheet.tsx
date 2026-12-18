'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import {
  type KeyboardEvent,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { gsap } from 'gsap';
import {
  BadgeCheck,
  ChevronRight,
  FileSearch,
  Lock,
  Mail,
  MessageCircle,
  NotebookPen,
  Pin,
  ScrollText,
  X,
} from 'lucide-react';

// DEFAULT: 고정 게시물의 예시 질문. 누르면 입력창에 채우기만 하고 바로 보내지 않는다.
const PROMPTS = [
  { icon: FileSearch, text: '최근 확정된 학습 보고서 찾아줘' },
  { icon: ScrollText, text: '이 문서 핵심만 세 줄로 요약해줘' },
  { icon: NotebookPen, text: '보고서 초안 문장 같이 다듬어줘' },
];
const SKILLS = [
  {
    icon: FileSearch,
    title: '필요한 문서 찾기',
    text: '내가 볼 수 있는 문서 안에서만 찾아요.',
  },
  {
    icon: ScrollText,
    title: '긴 내용 요약하기',
    text: '회의록·보고서의 핵심을 짧게 정리해요.',
  },
  {
    icon: NotebookPen,
    title: '보고서 초안 함께 다듬기',
    text: '문장을 읽기 쉽게 고치는 걸 도와요.',
  },
];
const TABS = [
  { id: 'posts', label: '게시물' },
  { id: 'about', label: '소개' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const portrait = {
  background: "#faf6f0 url('/images/omok-profile.webp') center / cover",
};

function Avatar({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={`block shrink-0 rounded-full ${className}`}
      style={portrait}
    />
  );
}

function Handle({ size = 16 }: { size?: number }) {
  return (
    <>
      <span className="font-[750] text-[#242027]">오목이</span>
      <BadgeCheck
        size={size}
        className="shrink-0 fill-[#7a1f2e] text-white"
        aria-label="Papers 공식 비서"
      />
    </>
  );
}

function PostAuthor() {
  return (
    <p className="m-0 mt-0.5 flex flex-wrap items-center gap-x-1 text-[13px]">
      <Handle size={14} />
      <span className="text-[#8c8491]">@omok</span>
    </p>
  );
}

export function OmokProfileSheet({
  onClose,
  onAsk,
  composerRef,
}: {
  onClose: () => void;
  /** 예시 질문을 입력창에 채운다. 없으면 시트만 닫는다. */
  onAsk?: (prompt: string) => void;
  /** 메시지·예시 질문으로 닫을 때 포커스를 옮길 입력창 */
  composerRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const sheet = useRef<HTMLElement>(null);
  const shade = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  // 메시지·예시 질문으로 닫을 때 포커스를 옮길 입력창. 누르는 순간 담아 cleanup에서 쓴다.
  const focusTarget = useRef<HTMLElement | null>(null);
  const [tab, setTab] = useState<Tab>('posts');
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({
    posts: null,
    about: null,
  });
  const baseId = useId();
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const context = gsap.context(() => {
      if (!reduced) {
        gsap.fromTo(
          sheet.current,
          { yPercent: 100 },
          { yPercent: 0, duration: 0.4, ease: 'power3.out' },
        );
        gsap.fromTo(
          shade.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25 },
        );
      }
    });
    return () => {
      context.revert();
      requestAnimationFrame(() => (focusTarget.current ?? previous)?.focus());
    };
  }, []);
  function close() {
    if (closing.current) return;
    closing.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose();
      return;
    }
    gsap.to(shade.current, { opacity: 0, duration: 0.2 });
    gsap.to(sheet.current, {
      yPercent: 100,
      duration: 0.25,
      ease: 'power2.in',
      onComplete: onClose,
    });
  }
  function message(prompt?: string) {
    focusTarget.current = composerRef?.current ?? null;
    if (prompt) onAsk?.(prompt);
    close();
  }
  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? TABS.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) %
            TABS.length;
    setTab(TABS[next].id);
    tabRefs.current[TABS[next].id]?.focus();
  }
  return (
    <div
      className={assistantClassNames('omokProfileOverlay')}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        if (event.key === 'Tab') {
          const items = sheet.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled):not([tabindex="-1"]), a[href]',
          );
          if (!items?.length) return;
          const first = items[0],
            last = items[items.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
    >
      <button
        ref={shade}
        className={assistantClassNames('omokProfileDim')}
        onClick={close}
        tabIndex={-1}
        aria-label="프로필 닫기"
      />
      <section
        ref={sheet}
        className={assistantClassNames('omokProfileSheet')}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${baseId}-name`}
      >
        <div className={assistantClassNames('omokProfileCover')}>
          <span className={assistantClassNames('omokProfileHandle')} />
          <button
            ref={closeButton}
            onClick={close}
            aria-label="오목이 프로필 닫기"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-5">
          <div className="flex items-start justify-between gap-3">
            <Avatar className="relative z-[1] -mt-10 size-20 border-4 border-white shadow-[0_3px_12px_#22112514]" />
            <button
              type="button"
              onClick={() => message()}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#7a1f2e] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#651826] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181b]"
            >
              <MessageCircle size={15} aria-hidden /> 메시지
            </button>
          </div>

          <h2
            id={`${baseId}-name`}
            className="m-0 mt-3 flex items-center gap-1 text-xl leading-tight"
          >
            <Handle size={19} />
          </h2>
          <p className="m-0 mt-0.5 text-[13px] text-[#8c8491]">@omok</p>

          <p className="m-0 mt-3 break-keep text-[13px] leading-[1.7] text-[#3d3740]">
            흩어진 문서를 모으고, 복잡한 이야기를 정리해요. 오늘도 당신의 보고서
            옆에 있을게요.
            <span className="mt-1 block font-medium text-[#9c435b]">
              #문서탐험가 #따뜻한햇살
            </span>
          </p>

          <p className="m-0 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#77727d]">
            <span className="inline-flex items-center gap-1">
              <Mail size={13} aria-hidden /> Papers 우체국
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock size={13} aria-hidden /> 권한 안의 문서만 찾아요
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i
                aria-hidden
                className="block size-1.5 rounded-full bg-[#43a877]"
              />
              함께 일하는 중
            </span>
          </p>
        </div>

        <div
          role="tablist"
          aria-label="오목이 프로필"
          onKeyDown={moveTab}
          className="mt-4 flex border-b border-[#efedf1]"
        >
          {TABS.map((t) => {
            const selected = tab === t.id;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(t.id)}
                className={`relative flex h-11 flex-1 items-center justify-center bg-transparent text-[13px] font-semibold transition-colors hover:bg-[#faf7f8] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#18181b] ${selected ? 'text-[#242027]' : 'text-[#8c8491]'}`}
              >
                {t.label}
                {selected && (
                  <i
                    aria-hidden
                    className="absolute bottom-0 h-1 w-12 rounded-full bg-[#7a1f2e]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          role="tabpanel"
          id={`${baseId}-panel-${tab}`}
          aria-labelledby={`${baseId}-tab-${tab}`}
          className="px-5 pb-4"
        >
          {tab === 'posts' ? (
            <>
              <article className="flex gap-3 border-b border-[#f1ecef] py-4">
                <Avatar className="relative size-10" />
                <div className="min-w-0 flex-1">
                  <p className="m-0 flex items-center gap-1 text-[11px] font-medium text-[#8c8491]">
                    <Pin size={12} aria-hidden /> 고정된 게시물
                  </p>
                  <PostAuthor />
                  <p className="m-0 mt-1.5 break-keep text-[13px] leading-[1.7] text-[#3d3740]">
                    안녕하세요! 권한에 맞는 사내 문서를 찾아서 근거와 함께 답해
                    드려요. 이렇게 물어보세요.
                  </p>
                  {/* 채팅 루트가 모든 버튼의 테두리를 지우므로 테두리는 목록 요소에 둔다. */}
                  <ul className="m-0 mt-3 list-none overflow-hidden rounded-2xl border border-[#eee5e9] bg-white p-0">
                    {PROMPTS.map(({ icon: Icon, text }) => (
                      <li
                        key={text}
                        className="border-t border-[#f3eef0] first:border-t-0"
                      >
                        <button
                          type="button"
                          onClick={() => message(text)}
                          className="flex w-full items-center gap-3 bg-transparent px-3.5 py-3 text-left transition-colors hover:bg-[#fbf5f7] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#18181b]"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#f6e7ea] text-[#7a1f2e]">
                            <Icon size={15} aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1 break-keep text-[13px] font-medium leading-snug text-[#3a2730]">
                            {text}
                          </span>
                          <ChevronRight
                            size={16}
                            aria-hidden
                            className="shrink-0 text-[#c4b3ba]"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="m-0 mt-2 text-[11px] text-[#9a929e]">
                    누르면 입력창에 채워져요. 보내기 전에 고칠 수 있어요.
                  </p>
                </div>
              </article>

              <article className="flex gap-3 py-4">
                <Avatar className="relative size-10" />
                <div className="min-w-0 flex-1">
                  <PostAuthor />
                  <p className="m-0 mt-1.5 break-keep text-[13px] leading-[1.7] text-[#3d3740]">
                    답할 때는 근거가 된 문서를 함께 보여 드려요. 내가 볼 수 없는
                    문서는 찾지 않아요.
                  </p>
                  <figure className="m-0 mt-3 overflow-hidden rounded-2xl border border-[#eee5e9] bg-white">
                    <div
                      role="img"
                      aria-label="종이로 접은 오목이 일러스트"
                      className="aspect-[16/9] w-full"
                      style={{
                        background:
                          "#f4e8e4 url('/images/omok-cover.webp') center 42% / cover",
                      }}
                    />
                    <figcaption className="px-3.5 py-2.5">
                      <span className="block text-[11px] text-[#9a929e]">
                        Papers 우체국
                      </span>
                      <span className="mt-0.5 block break-keep text-[13px] font-semibold text-[#242027]">
                        흩어진 문서, 오목이가 모아 드릴게요
                      </span>
                    </figcaption>
                  </figure>
                </div>
              </article>
            </>
          ) : (
            <ul className="m-0 grid list-none gap-4 p-0 py-4">
              {SKILLS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#f6e7ea] text-[#7a1f2e]">
                    <Icon size={16} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="m-0 text-[13px] font-semibold text-[#242027]">
                      {title}
                    </p>
                    <p className="m-0 mt-0.5 break-keep text-xs leading-[1.6] text-[#77727d]">
                      {text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
