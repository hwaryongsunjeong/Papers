'use client';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { ServerSearch } from '@/features/search/components/ServerDiscovery';

import { Notifications } from "@/features/search/components/PreviewNotifications";
import { usePreviewSearchState } from '../hooks/usePreviewSearchState';
import { PreviewSearchSection1 } from './PreviewSearchSection1';
export function PreviewSearch(props: Parameters<typeof usePreviewSearchState>[0]) {
 const model = usePreviewSearchState(props);
 const {  } = model;
 return (
    <PreviewSearchSection1 {...model} />
  );
}

export function Search(props: {
  initial: string;
  filters?: Record<string, string | undefined>;
}) {
  return useProduct() ? (
    <ServerSearch initial={props.initial} />
  ) : (
    <PreviewSearch {...props} />
  );
}
export { Notifications } from "@/features/search/components/PreviewNotifications";
