import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseBrowser } from '@/components/CourseBrowser';

export const metadata: Metadata = { title: '강좌' };

// 검색어·카테고리는 클라이언트에서 읽어 페이지를 정적으로 둔다.
export default function CoursesPage() {
  return (
    <Suspense>
      <CourseBrowser />
    </Suspense>
  );
}
