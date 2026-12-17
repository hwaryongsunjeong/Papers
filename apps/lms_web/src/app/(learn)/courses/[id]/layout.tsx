import type { ReactNode } from 'react';
import { LearningLayout } from '@/components/LearningLayout';
export default async function Layout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  return <LearningLayout id={(await params).id}>{children}</LearningLayout>;
}
