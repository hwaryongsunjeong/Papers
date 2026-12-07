'use client';
import { CircleHelp } from 'lucide-react';
import { usePageGuide } from '@/features/home/model/usePageGuide';

export function PageHelp() {
  const guide = usePageGuide();
  return (
    <button type="button" className="pageHelpButton" onClick={guide}>
      <CircleHelp size={17} /> 알아보기
    </button>
  );
}
