import { LoadingState } from '@/components/common/LoadingState';
import { Suspense, type ReactNode } from 'react';
export default function Layout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingState />}>{children}</Suspense>;
}
