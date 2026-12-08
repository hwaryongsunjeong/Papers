import { LoadingState } from '@/components/common/LoadingState';
import { Suspense, type ReactNode } from 'react';
import { ProductProvider } from '@/providers/ProductProvider';
import { ProductFrame } from '@/features/home/components/AppFrame';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState />}>
      <ProductProvider>
        <ProductFrame>{children}</ProductFrame>
      </ProductProvider>
    </Suspense>
  );
}
