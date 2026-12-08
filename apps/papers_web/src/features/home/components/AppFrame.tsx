'use client';
import { LoadingState } from '@/components/common/LoadingState';

import { useProduct } from '@/features/workspace/model/ProductProvider';

import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';

import { AppFrameShell } from './AppFrameShell';
const FrameContext = createContext(false);
export function AppFrame(props: ComponentProps<typeof AppFrameShell>) {
  const mounted = useContext(FrameContext);
  if (mounted) return <>{props.children}</>;
  return (
    <FrameContext.Provider value={true}>
      <AppFrameShell {...props} />
    </FrameContext.Provider>
  );
}
/** The real workspace shell stays mounted across route changes. Preview pages
 * retain their own sample-specific shell without nesting another sidebar. */
export function ProductFrame({ children }: { children: ReactNode }) {
  const product = useProduct();
  if (!product)
    return (
      <AppFrame spaces={[]} base="/">
        {children}
      </AppFrame>
    );
  return (
    <AppFrame
      spaces={product.spaces}
      base={product.space ? `/spaces/${product.space.id}` : '/'}
    >
      {product.loading ? (
        <LoadingState>페이지 내용을 불러오고 있어요.</LoadingState>
      ) : (
        children
      )}
    </AppFrame>
  );
}
