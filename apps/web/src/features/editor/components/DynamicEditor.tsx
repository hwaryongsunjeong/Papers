'use client';
import dynamic from 'next/dynamic';
export const DynamicEditor = dynamic(
  () => import('@/features/editor/components/RichEditor'),
  {
    ssr: false,
    loading: () => <p role="status">문서를 불러오는 중이에요.</p>,
  },
);
