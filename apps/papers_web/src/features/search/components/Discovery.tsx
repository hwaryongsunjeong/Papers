'use client';

import { DocumentSearchV2 } from './DocumentSearchV2';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { useProduct } from '@/providers/ProductProvider';
import { ServerSearch } from '@/features/search/components/ServerDiscovery';

import { usePreviewSearchState } from '../hooks/usePreviewSearchState';
import { SearchResults } from './SearchResults';
export function PreviewSearch(
  props: Parameters<typeof usePreviewSearchState>[0],
) {
  const model = usePreviewSearchState(props);
  return <SearchResults {...model} />;
}

export function Search(props: {
  initial: string;
  filters?: Record<string, string | undefined>;
}) {
  const product = useProduct();
  const session = useAuthenticatedIdentity();
  if (session)
    return <DocumentSearchV2 key={JSON.stringify(props)} {...props} />;
  return product ? (
    <ServerSearch initial={props.initial} />
  ) : (
    <PreviewSearch {...props} />
  );
}
export { Notifications } from '@/features/search/components/PreviewNotifications';
