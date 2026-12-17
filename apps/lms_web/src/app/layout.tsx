import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { LearnerProvider } from '@/components/LearnerProvider';

export const metadata: Metadata = {
  title: { default: '에듀페이퍼스', template: '%s | 에듀페이퍼스' },
  description: '초·중·고 학생을 위한 온라인 강좌, 에듀페이퍼스',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-dvh font-sans">
        <LearnerProvider>{children}</LearnerProvider>
      </body>
    </html>
  );
}
