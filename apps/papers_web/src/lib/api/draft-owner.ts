import type { QueryClient } from '@tanstack/react-query';
import type { Account } from './types';
import { sessionKey } from './query-client';

/** Remember only the last authenticated ID, independently of query cache lifetime. */
export function watchDraftOwner(client: QueryClient) {
  let owner = client.getQueryData<Account>(sessionKey)?.user?.id;
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (
      event.query.queryKey.length !== 1 ||
      event.query.queryKey[0] !== sessionKey[0]
    )
      return;
    const account = event.query.state.data as Account | undefined;
    if (account?.user) owner = account.user.id;
    // An expired session can still have its own unsaved draft. Cache GC is not
    // evidence of logout, and must not broaden warnings to all stored accounts.
  });
  return {
    hasDraft: (drafts: ReadonlyMap<string, unknown>) =>
      !!owner && drafts.has(owner),
    unsubscribe,
  };
}
