import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, PUT } from '@/app/api/catalog/[...path]/route';

const writeContext = {
  params: Promise.resolve({
    path: ['learners', 'learner01', 'reviews', 'track01'],
  }),
};
const readContext = { params: Promise.resolve({ path: ['tracks'] }) };
beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('LMS_API_URL', 'http://lms-api.lms.svc.cluster.local:4030');
  vi.stubEnv('LMS_WEB_ORIGIN', 'https://lms.paperbird.cloud');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function write(origin: string, host = 'lms.paperbird.cloud') {
  return new NextRequest(
    'http://lms-web:3001/api/catalog/learners/learner01/reviews/track01',
    {
      method: 'PUT',
      headers: { origin, host, 'content-type': 'application/json' },
      body: JSON.stringify({ rating: 5, text: '후기' }),
    },
  );
}
describe('LMS API behind HTTPS ingress', () => {
  it('accepts the configured HTTPS Origin over the internal HTTP hop', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    expect(
      (await PUT(write('https://lms.paperbird.cloud'), writeContext)).status,
    ).toBe(200);
    const [url, options] = fetcher.mock.calls[0];
    expect(String(url)).toBe(
      'http://lms-api.lms.svc.cluster.local:4030/v1/learners/learner01/reviews/track01',
    );
    expect(options.headers.Origin).toBe('https://lms.paperbird.cloud');
  });
  it('rejects an attacker Origin even when Host matches it', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(
      (
        await PUT(
          write('https://attacker.example', 'attacker.example'),
          writeContext,
        )
      ).status,
    ).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('fails closed instead of requesting localhost when production config is absent', async () => {
    vi.stubEnv('LMS_API_URL', '');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(
      (
        await GET(
          new NextRequest('https://lms.paperbird.cloud/api/catalog/tracks'),
          readContext,
        )
      ).status,
    ).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects a production HTTP web origin', async () => {
    vi.stubEnv('LMS_WEB_ORIGIN', 'http://lms.paperbird.cloud');
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    expect(
      (await PUT(write('http://lms.paperbird.cloud'), writeContext)).status,
    ).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('reads from the configured API while preserving query parameters', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    expect(
      (
        await GET(
          new NextRequest(
            'https://lms.paperbird.cloud/api/catalog/tracks?limit=2',
          ),
          readContext,
        )
      ).status,
    ).toBe(200);
    expect(String(fetcher.mock.calls[0][0])).toBe(
      'http://lms-api.lms.svc.cluster.local:4030/v1/tracks?limit=2',
    );
  });
  it('supports an explicitly configured loopback origin for next start integration tests', async () => {
    vi.stubEnv('LMS_WEB_ORIGIN', 'http://localhost:3001');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{}', { status: 200 })),
    );
    expect(
      (await PUT(write('http://localhost:3001'), writeContext)).status,
    ).toBe(200);
  });
});
