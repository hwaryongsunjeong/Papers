import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { api } from './client';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('204 응답을 성공으로 처리한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
  );
  expect(await api('identity', '/account/profile')).toBeUndefined();
});
it('잘못된 성공 JSON을 저장 성공으로 취급하지 않는다', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(new Response('<html>gateway</html>', { status: 200 })),
  );
  await expect(api('identity', '/auth/me')).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
});
it('변경 요청에는 CSRF가 필요하고 자동 재시도하지 않는다', async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetcher);
  await expect(
    api('identity', '/account/profile', { method: 'PATCH', body: {} }),
  ).rejects.toMatchObject({ code: 'CSRF_REQUIRED' });
  expect(fetcher).not.toHaveBeenCalled();
  await expect(
    api('identity', '/account/profile', {
      method: 'PATCH',
      csrf: 'fixture',
      body: {},
    }),
  ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it('라우트 이탈의 AbortError를 네트워크 오류로 변환하지 않는다', async () => {
  const controller = new AbortController();
  controller.abort();
  vi.stubGlobal(
    'fetch',
    vi.fn((_url, options) => Promise.reject(options.signal.reason)),
  );
  await expect(
    api('identity', '/auth/me', { signal: controller.signal }),
  ).rejects.toMatchObject({ name: 'AbortError' });
});
it('느린 응답은 지정한 제한 시간에 중단한다', async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_url, options) =>
        new Promise((_resolve, reject) =>
          options.signal.addEventListener(
            'abort',
            () => reject(options.signal.reason),
            { once: true },
          ),
        ),
    ),
  );
  const result = expect(
    api('identity', '/auth/me', { timeoutMs: 30 }),
  ).rejects.toMatchObject({ code: 'REQUEST_TIMEOUT' });
  await vi.advanceTimersByTimeAsync(31);
  await result;
});
it('권한 오류의 HTTP 상태와 서비스 코드를 유지한다', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { code: 'ADMIN_REQUIRED', message: '관리자만 변경할 수 있습니다.' },
          { status: 403 },
        ),
      ),
  );
  await expect(api('identity', '/spaces/x/settings')).rejects.toMatchObject({
    status: 403,
    code: 'ADMIN_REQUIRED',
  });
});

it('AbortSignal.any가 없는 브라우저에서도 요청과 취소를 처리한다', async () => {
  const original = Object.getOwnPropertyDescriptor(AbortSignal, 'any');
  Object.defineProperty(AbortSignal, 'any', {
    value: undefined,
    configurable: true,
  });
  try {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url, options) =>
          new Promise((_resolve, reject) =>
            options.signal.addEventListener('abort', () =>
              reject(options.signal.reason),
            ),
          ),
      ),
    );
    const result = expect(
      api('identity', '/auth/me', { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await result;
  } finally {
    if (original) Object.defineProperty(AbortSignal, 'any', original);
  }
});

describe('schema 검증 (웹 기반 공사 1단계)', () => {
  const account = z.object({ csrfToken: z.string(), user: z.null() });
  it('스키마에 맞는 응답은 검증된 값으로 돌려준다', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ csrfToken: 'c', user: null, extra: 1 }),
        ),
    );
    await expect(
      api('identity', '/auth/me', { schema: account }),
    ).resolves.toEqual({ csrfToken: 'c', user: null });
  });
  it('스키마와 다른 응답은 INVALID_RESPONSE로 거부한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ csrfToken: 3 })),
    );
    await expect(
      api('identity', '/auth/me', { schema: account }),
    ).rejects.toMatchObject({ code: 'INVALID_RESPONSE', status: 200 });
  });
  it('스키마가 없으면 기존처럼 동작한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ anything: true })),
    );
    await expect(api('identity', '/auth/me')).resolves.toEqual({
      anything: true,
    });
  });
});
