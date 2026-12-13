import Link from 'next/link';
import { Bell, Search } from 'lucide-react';
import { learner } from '@/data/learner';
import { Brand } from './Brand';

/** 상단 헤더. 로그인된 학습자를 가정한다. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-5">
        <Brand />
        <nav className="hidden items-center gap-5 text-[15px] font-semibold md:flex">
          <Link href="/courses" className="text-ink no-underline">
            강좌
          </Link>
          <Link
            href="/courses?mine=1"
            className="text-sub no-underline hover:text-ink"
          >
            내 학습
          </Link>
          <span className="text-sub/70" title="준비 중">
            로드맵
          </span>
        </nav>
        <form
          action="/courses"
          className="ml-auto hidden h-10 w-full max-w-sm items-center gap-2 rounded-full bg-surface px-4 sm:flex"
        >
          <Search size={17} className="shrink-0 text-sub" />
          <input
            name="q"
            aria-label="강좌 검색"
            placeholder="배우고 싶은 강좌를 검색해 보세요"
            className="h-full w-full bg-transparent text-sm outline-none placeholder:text-sub"
          />
        </form>
        <div className="ml-auto flex items-center gap-3 sm:ml-0">
          <button
            type="button"
            aria-label="알림"
            className="relative grid size-9 place-items-center rounded-full text-sub hover:bg-surface"
          >
            <Bell size={19} />
            <span className="absolute top-2 right-2 size-1.5 rounded-full bg-bad" />
          </button>
          <span className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand">
              {learner.name.slice(0, 1)}
            </span>
            <span className="hidden text-sm font-semibold lg:inline">
              {learner.name}
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
