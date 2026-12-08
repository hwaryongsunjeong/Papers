'use client';
import { CircleHelp } from 'lucide-react';
import { usePageGuide } from '@/features/home/model/usePageGuide';

export function PageHelp() {
  const guide = usePageGuide();
  return (
    <button
      type="button"
      className="fixed right-5 bottom-4 z-35 inline-flex min-h-10 items-center gap-[7px] rounded-[999px] border border-[#e3dce0] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#741f30] shadow-[0_3px_14px_#25151b12] max-[601px]:right-3 max-[601px]:bottom-3"
      onClick={guide}
    >
      <CircleHelp size={17} /> 알아보기
    </button>
  );
}
