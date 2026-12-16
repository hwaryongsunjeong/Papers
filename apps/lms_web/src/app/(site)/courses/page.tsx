import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CourseBrowser } from '@/components/CourseBrowser';

export const metadata: Metadata = { title: '강좌' };

// 필터를 URL에 유지하고 브라우저에서 공개 LMS 카탈로그를 조회한다.
export default function CoursesPage() {
  return (
    <Suspense>
      <CourseBrowser />
    </Suspense>
  );
}
