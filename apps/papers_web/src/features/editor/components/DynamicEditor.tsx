'use client';
import { EditorBodySkeleton } from '@/components/common/skeletons/DocumentSkeleton';
import dynamic from 'next/dynamic';
export const DynamicEditor = dynamic(
  () => import('@/features/editor/components/RichEditor'),
  {
    ssr: false,
    loading: () => <EditorBodySkeleton />,
  },
);
