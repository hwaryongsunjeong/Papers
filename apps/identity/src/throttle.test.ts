import { expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { Identity } from './auth.js';
vi.mock('@papers/server', async (original) => ({
  ...(await original<typeof import('@papers/server')>()),
  database: () => ({}),
}));

it('비필수 청소가 실패해도 필수 IP 제한을 실행하고 청소 재시도는 제한한다', async () => {
  const identity = new Identity();
  const cleanup = vi.spyOn(identity.rateLimit, 'cleanup').mockRejectedValue(
    Object.assign(new Error('sensitive SQL password=fixture'), {
      code: 'ECONNREFUSED',
    }),
  );
  const consume = vi.spyOn(identity.rateLimit, 'consume').mockResolvedValue();
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    await expect(
      identity.throttle({ ip: '127.0.0.1' } as Request),
    ).resolves.toBeUndefined();
    await identity.throttle({ ip: '127.0.0.1' } as Request);
    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(consume).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledExactlyOnceWith(
      'Auth rate cleanup deferred',
      'ECONNREFUSED',
    );
    cleanup.mockRejectedValue({
      code: 'password=fixture',
      sql: 'sensitive SQL',
    });
    now.mockReturnValue(61000);
    await identity.throttle({ ip: '127.0.0.1' } as Request);
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenLastCalledWith(
      'Auth rate cleanup deferred',
      'UNCLASSIFIED',
    );
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/password|fixture|SQL/);
    consume.mockRejectedValue(new Error('required limiter unavailable'));
    await expect(
      identity.throttle({ ip: '127.0.0.1' } as Request),
    ).rejects.toThrow('required limiter unavailable');
  } finally {
    now.mockRestore();
    log.mockRestore();
  }
});
