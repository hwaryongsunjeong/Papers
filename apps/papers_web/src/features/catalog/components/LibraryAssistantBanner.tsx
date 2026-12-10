'use client';
import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { OmokChat } from '@/features/assistant/components/OmokChat';

export function LibraryAssistantBanner({ space }: { space: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative isolate mb-5 flex min-h-44 w-full items-center justify-start overflow-hidden rounded-xl border-0 bg-[#fbf1e5] px-6 text-left"
      >
        <Image
          src="/images/templates-banner.webp"
          alt=""
          loading="eager"
          fill
          sizes="900px"
          className="-z-20 object-cover object-center"
        />
        <span
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#fff5e9_0%,#fff5e9e8_35%,transparent_75%)]"
        />
        <span className="max-w-[70%] mr-auto py-5">
          <strong className="block text-2xl sm:text-3xl leading-snug font-semibold">
            좋은 문서의 시작, 오목이와 함께
          </strong>
          <span className="mt-1 block text-xs text-secondary-foreground">
            우리 팀에 맞는 양식을 찾고, 나만의 문서로 완성하세요.
          </span>
          <span className="mt-4 inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-primary">
            오목이에게 물어보기 <ArrowUpRight size={13} />
          </span>
        </span>
      </button>
      <OmokChat open={open} onClose={() => setOpen(false)} space={space} />
    </>
  );
}
