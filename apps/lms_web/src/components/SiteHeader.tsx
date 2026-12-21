import Link from 'next/link';

import { LearnerPicker } from './LearnerPicker';
import { Brand } from './Brand';

/** 로그인 없이 체험할 학습자를 선택한다. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-3 px-4 sm:gap-8">
        <Brand />
        <nav className="flex items-center gap-3 whitespace-nowrap text-sm font-semibold sm:gap-6">
          <Link href="/courses" className="text-ink no-underline">
            강좌
          </Link>
          <Link
            href="/courses?mine=1"
            className="text-sub no-underline hover:text-brand"
          >
            내 학습
          </Link>
        </nav>
        <div className="ml-auto">
          <LearnerPicker />
        </div>
      </div>
    </header>
  );
}
