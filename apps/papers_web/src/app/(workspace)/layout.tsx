import { LoadingState } from '@/components/common/LoadingState';
import { Suspense, type ReactNode } from 'react';
import { ProductProvider } from '@/providers/ProductProvider';
import { ProductFrame } from '@/features/home/components/AppFrame';
import { WorkspaceAuth } from '@/features/auth/components/WorkspaceAuth';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingState />}>
      <WorkspaceAuth>
        <ProductProvider>
          <ProductFrame>{children}</ProductFrame>
        </ProductProvider>
      </WorkspaceAuth>
    </Suspense>
  );
}
