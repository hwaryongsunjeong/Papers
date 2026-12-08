'use client';
import { SkeletonState } from '@/components/common/LoadingState';
import dynamic from 'next/dynamic';
export const DynamicEditor = dynamic(
  () => import('@/features/editor/components/RichEditor'),
  {
    ssr: false,
    loading: () => <SkeletonState compact />,
  },
);
