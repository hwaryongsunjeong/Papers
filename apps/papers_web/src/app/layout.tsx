import '../styles/tokens.css';
import '../styles/motion.css';
import { QueryProvider } from '@/providers/QueryProvider';
import type { ReactNode } from 'react';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
