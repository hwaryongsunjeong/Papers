import '../styles/tokens.css';
import type { Viewport } from 'next';
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
};
import { QueryProvider } from '@/providers/QueryProvider';
import { Suspense, type ReactNode } from 'react';
import { NavigationFeedback } from '@/components/common/NavigationFeedback';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <QueryProvider>
          {children}
          <Suspense fallback={null}>
            <NavigationFeedback />
          </Suspense>
        </QueryProvider>
      </body>
    </html>
  );
}
