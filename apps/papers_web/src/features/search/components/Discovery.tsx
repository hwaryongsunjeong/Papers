'use client';

import { useProduct } from '@/providers/ProductProvider';
import { ServerSearch } from '@/features/search/components/ServerDiscovery';

import { Notifications } from "@/features/search/components/PreviewNotifications";
import { usePreviewSearchState } from '../hooks/usePreviewSearchState';
import { SearchResults } from './SearchResults';
export function PreviewSearch(props: Parameters<typeof usePreviewSearchState>[0]) {
 const model = usePreviewSearchState(props);
 return (
    <SearchResults {...model} />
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
