import { expect, it } from 'vitest';
import { createQueryClient, sessionKey } from './query-client';
import { watchDraftOwner } from './draft-owner';

it('다른 계정으로 바뀐 뒤 세션 캐시가 제거되어도 이전 계정 초안은 경고하지 않는다', () => {
  const client = createQueryClient();
  const owner = watchDraftOwner(client);
  const drafts = new Map([['A', {}]]);
  expect(owner.hasDraft(drafts)).toBe(false);
  client.setQueryData(sessionKey, { user: { id: 'A' } });
  expect(owner.hasDraft(drafts)).toBe(true);
  client.setQueryData(sessionKey, { user: null });
  expect(owner.hasDraft(drafts)).toBe(true);
  client.setQueryData(sessionKey, { user: { id: 'B' } });
  client.removeQueries({ queryKey: sessionKey });
  expect(owner.hasDraft(drafts)).toBe(false);
  drafts.set('B', {});
  expect(owner.hasDraft(drafts)).toBe(true);
  drafts.delete('B');
  expect(owner.hasDraft(drafts)).toBe(false);
  owner.unsubscribe();
  client.clear();
});
