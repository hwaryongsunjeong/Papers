import { expect, it, vi } from 'vitest';
import { Documents } from './documents.js';
import type { IdentityGateway } from './identity.js';
import type { Request } from 'express';
import { transaction } from '@papers/server';
vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  database: () => ({}),
  transaction: vi.fn(),
}));
const id = '11111111-1111-4111-8111-111111111111';
const reviewer = '22222222-2222-4222-8222-222222222222';
const actor = {
  user: { id, name: 'author', email: 'a@example.test' },
  csrfToken: 'fixture',
  companies: [],
  spaces: [],
  space: {
    id,
    companyId: id,
    role: 'member',
    teamId: null,
    name: 'space',
    color: '#000000',
    gameId: null,
  },
};
it('멤버 확인은 트랜잭션 전에 끝내고 잠금 뒤 버전을 다시 확인한다', async () => {
  let locked = false;
  const member = vi.fn(async () => {
    expect(locked).toBe(false);
    return { id: reviewer, role: 'leader', status: 'active' };
  });
  const docs = new Documents({ member } as unknown as IdentityGateway);
  vi.spyOn(docs, 'actor').mockResolvedValue(actor);
  const snapshot = {
    id,
    company_id: id,
    space_id: id,
    author_id: id,
    reviewer_id: reviewer,
    parent_id: null,
    title: '제목',
    content_json: { schemaVersion: 1 as const, blocks: [] },
    body: '본문',
    status: 'draft' as const,
    version: 1,
    template_id: null,
    current_reason: null,
    created_at: '',
    updated_at: '',
  };
  vi.spyOn(docs, 'get')
    .mockResolvedValueOnce(snapshot)
    .mockResolvedValueOnce({ ...snapshot, version: 2 });
  vi.mocked(transaction).mockImplementation(async (_db, action) => {
    locked = true;
    return action({} as never);
  });
  await expect(
    docs.patch({} as Request, id, id, {
      version: 1,
      title: '수정',
      referenceIds: [],
    }),
  ).rejects.toThrow('다른 변경');
  expect(member).toHaveBeenCalledTimes(1);
  expect(transaction).toHaveBeenCalledTimes(1);
});
it('참조자 100명을 확인해도 동시에 최대 8개 요청만 보낸다', async () => {
  let active = 0,
    maximum = 0;
  const member = vi.fn(async () => {
    maximum = Math.max(maximum, ++active);
    await Promise.resolve();
    active--;
    return {};
  });
  const docs = new Documents({ member } as unknown as IdentityGateway);
  await docs.members(
    {} as Request,
    actor,
    null,
    Array.from({ length: 100 }, (_, i) => String(i)),
  );
  expect(member).toHaveBeenCalledTimes(100);
  expect(maximum).toBeLessThanOrEqual(8);
});
