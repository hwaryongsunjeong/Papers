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
        className="relative isolate my-4 flex min-h-40 w-full items-center justify-start overflow-hidden rounded-xl border-0 bg-[#fbf1e5] px-5 text-left"
      >
        <Image
          src="/images/templates-banner.webp"
          alt=""
          fill
          sizes="900px"
          className="-z-20 object-cover object-center"
        />
        <span
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#fff5e9_0%,#fff5e9e8_35%,transparent_75%)]"
        />
        <span className="max-w-[65%] mr-auto">
          <strong className="block text-[18px] leading-snug font-semibold">
            어떤 글이 필요한가요?
          </strong>
          <span className="mt-1 block text-[12px] text-secondary-foreground">
            오목이와 함께 시작해 보세요.
          </span>
          <span className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
            오목이에게 물어보기 <ArrowUpRight size={13} />
          </span>
        </span>
      </button>
      <OmokChat open={open} onClose={() => setOpen(false)} space={space} />
    </>
  );
}
