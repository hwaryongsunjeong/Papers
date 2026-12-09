'use client';

import { useMarketingShellState } from '../hooks/useMarketingShellState';
import { MarketingSiteLayout } from './MarketingSiteLayout';
export function MarketingShell(
  props: Parameters<typeof useMarketingShellState>[0],
) {
  const model = useMarketingShellState(props);
  return <MarketingSiteLayout {...model} />;
}
