import { Suspense, type ReactNode } from 'react';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-8">
          화면을 불러오고 있어요.
        </p>
      }
    >
      {children}
    </Suspense>
  );
}
