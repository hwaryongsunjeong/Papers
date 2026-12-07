import { Suspense, type ReactNode } from 'react';
import { ProductProvider } from '@/features/workspace/model/ProductProvider';
import { ProductFrame } from '@/features/home/components/AppFrame';
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status">워크스페이스를 불러오고 있어요.</p>}>
      <ProductProvider>
        <ProductFrame>{children}</ProductFrame>
      </ProductProvider>
    </Suspense>
  );
}
