import type { ReactNode } from 'react';
import { StatusPanel } from '@/components/common/StatusPanel';
export function ComingSoon({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <StatusPanel
      title={title}
      description="더 편하게 일할 수 있도록 준비하고 있어요. 준비가 끝나면 이곳에서 만나보세요."
    >
      {children}
    </StatusPanel>
  );
}
