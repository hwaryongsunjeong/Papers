'use client';

import { ShellTools } from '@/features/home/components/ShellTools';
import { Shell, Main } from '@/components/common/AppLayout';

import { useAppFrame } from '../hooks/useAppFrame';
import { ToolPanelProvider } from '../hooks/useToolPanel';
import { ShellSidebar } from './ShellSidebar';
import { ShellMobileMenu } from './ShellMobileMenu';
export function AppFrameShell(props: Parameters<typeof useAppFrame>[0]) {
  const model = useAppFrame(props);
  const { children, logoutError, home, sample, base, compact, main } = model;
  return (
    <ToolPanelProvider>
      <Shell data-compact={compact}>
        <ShellSidebar {...model} />
        <Main ref={main} data-content-workspace={!home}>
          <ShellMobileMenu {...model} />
          {logoutError && <p role="alert">{logoutError}</p>}
          {children}
        </Main>
        <ShellTools
          base={base}
          sample={sample}
          scrollToTop={() =>
            main.current?.scrollTo({
              top: 0,
              behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                .matches
                ? 'auto'
                : 'smooth',
            })
          }
        />
      </Shell>
    </ToolPanelProvider>
  );
}
