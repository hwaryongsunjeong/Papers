import { expect, it, vi } from 'vitest';
import { rows, write } from '@papers/server';
import { AuthRateLimiter } from './rate-limit.js';
import { CompanyAdministration } from './company-administration.js';
import { companyName } from './company-policy.js';
vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  rows: vi.fn(),
  write: vi.fn(),
}));

it('100명 한도에 batch 크기 전체를 예약하고 초과 시 증가하지 않는다', async () => {
  const rate = new AuthRateLimiter({} as never);
  vi.mocked(rows).mockResolvedValue([{ count: 51, expired: 0 }] as never);
  vi.mocked(write).mockResolvedValue({} as never);
  await expect(
    rate.consumeWithin({} as never, 'admin-invite-company', 'key', 50),
  ).rejects.toThrow();
  expect(
    vi.mocked(write).mock.calls.filter(([, _sql]) => _sql.startsWith('UPDATE')),
  ).toHaveLength(0);
  vi.mocked(write).mockClear();
  vi.mocked(rows).mockResolvedValue([{ count: 50, expired: 0 }] as never);
  await rate.consumeWithin({} as never, 'admin-invite-company', 'key', 50);
  expect(vi.mocked(write).mock.calls.at(-1)?.[2]).toEqual([
    50,
    'admin-invite-company',
    'key',
  ]);
});
it('수신자 5회/15분·1회/60초 제한과 만료 초기화를 적용한다', async () => {
  const rate = new AuthRateLimiter({} as never);
  for (const [scope, count] of [
    ['admin-invite-email', 5],
    ['admin-invite-cooldown', 1],
  ] as const) {
    vi.mocked(rows).mockResolvedValue([{ count, expired: 0 }] as never);
    await expect(
      rate.consumeWithin({} as never, scope, 'key'),
    ).rejects.toThrow();
  }
  vi.mocked(write).mockClear();
  vi.mocked(rows).mockResolvedValue([{ count: 5, expired: 1 }] as never);
  await rate.consumeWithin({} as never, 'admin-invite-cooldown', 'key');
  expect(vi.mocked(write).mock.calls.at(-1)?.[2]).toEqual([
    1,
    60,
    'admin-invite-cooldown',
    'key',
  ]);
});
it('대표·회사·수신자 예약은 같은 트랜잭션을 사용하고 실패를 전파한다', async () => {
  const service = new CompanyAdministration({ db: {} } as never),
    db = {} as never;
  const consume = vi
    .spyOn(AuthRateLimiter.prototype, 'consumeWithin')
    .mockResolvedValue();
  try {
    await service.reserveDelivery(db, 'company', 'owner', [
      'b@example.test',
      'a@example.test',
    ]);
    expect(consume.mock.calls.map((c) => [c[0], c[1], c[3]])).toEqual([
      [db, 'admin-invite-owner', 2],
      [db, 'admin-invite-company', 2],
      [db, 'admin-invite-email', undefined],
      [db, 'admin-invite-cooldown', undefined],
      [db, 'admin-invite-email', undefined],
      [db, 'admin-invite-cooldown', undefined],
    ]);
    consume.mockRejectedValue(new Error('limited'));
    await expect(
      service.reserveDelivery(db, 'company', 'owner', ['x@example.test']),
    ).rejects.toThrow('limited');
  } finally {
    consume.mockRestore();
  }
});
it('회사 이름은 링크·제어 문자 없이 일반 상호를 허용한다', () => {
  for (const name of [
    'https://example.test',
    'www.example.test',
    '팀\n회사',
    '회사\r',
    '\t회사',
  ])
    expect(companyName.safeParse(name).success).toBe(false);
  expect(companyName.parse('  Papers Inc.  ')).toBe('Papers Inc.');
});
