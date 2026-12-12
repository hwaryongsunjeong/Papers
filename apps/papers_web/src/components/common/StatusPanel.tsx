import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, LockKeyhole, Sparkles } from 'lucide-react';

/**
 * 권한 없음·준비 중 같은 상태 화면. 오목이가 상황을 알려 주고 돌아갈 곳을 안내한다.
 * restricted: 접근 권한이 없을 때(자물쇠 배지, "접근 권한 필요" 표시와 요청 안내)
 */
export function StatusPanel({
  title,
  description,
  restricted = false,
  hint,
  children,
}: {
  title: string;
  description: string;
  restricted?: boolean;
  /** 권한 요청 방법 같은 보조 안내. restricted면 기본 문구를 쓴다. */
  hint?: ReactNode;
  children?: ReactNode;
}) {
  const help =
    hint ??
    (restricted
      ? '필요한 권한이 있다면 팀장이나 관리자에게 요청해 주세요.'
      : null);
  return (
    <section
      data-workspace
      className="my-auto flex w-full max-w-lg self-center flex-col items-center px-5 py-12 text-center"
    >
      <div className="relative mb-7 grid size-44 place-items-center">
        <span
          aria-hidden
          className="absolute inset-0 rounded-full bg-[#fbf3ea]"
        />
        <span
          aria-hidden
          className="absolute -top-1 right-3 size-9 rounded-full bg-[#f6e3dc]"
        />
        <span
          aria-hidden
          className="relative size-28 rounded-full shadow-[0_10px_30px_#7a1f2e1f] ring-8 ring-white [background:#faf6f0_url('/images/omok-profile.webp')_center_/_cover]"
        />
        <span className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-primary text-white ring-4 ring-white">
          {restricted ? <LockKeyhole size={18} /> : <Sparkles size={18} />}
        </span>
      </div>
      {/* 메인 영역의 p 여백 초기화 규칙을 피하려고 간격은 감싸는 요소의 gap으로 준다. */}
      <div className="flex flex-col items-center gap-2">
        <span className="rounded-full bg-[#f6e8ec] px-3 py-1 text-[11px] font-semibold text-primary">
          {restricted ? '접근 권한 필요' : '준비 중'}
        </span>
        <h1 className="mt-1 mb-0 text-2xl font-bold tracking-tight">{title}</h1>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
      {help && (
        <div className="mt-5 w-full max-w-sm rounded-xl bg-muted/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          {help}
        </div>
      )}
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white no-underline transition-opacity hover:opacity-90"
      >
        <ArrowLeft size={15} />내 업무 공간으로
      </Link>
    </section>
  );
}
