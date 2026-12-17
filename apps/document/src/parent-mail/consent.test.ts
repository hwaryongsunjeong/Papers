import { createServer } from 'node:http';
import { expect, it } from 'vitest';
import { CurrentConsent } from './consent.js';
it('authenticates a fresh HTTP consent read and rejects missing, malformed or mismatched answers', async () => {
  let status = 200,
    body: unknown = {
      user_id: 'u1',
      guardian_email: 'parent@example.com',
      granted: true,
      version: 3,
      updated_at: '2026-12-17T00:00:00.000Z',
    },
    seen = '';
  const server = createServer((req, res) => {
    seen = req.headers.authorization ?? '';
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const client = new CurrentConsent(
      `http://127.0.0.1:${(server.address() as { port: number }).port}`,
      'x'.repeat(40),
    );
    expect((await client.read('u1')).granted).toBe(true);
    expect(seen).toBe('Bearer ' + 'x'.repeat(40));
    body = { ...(body as object), granted: false };
    expect((await client.read('u1')).granted).toBe(false);
    for (const value of [
      {},
      { ...(body as object), user_id: 'other' },
      { ...(body as object), granted: 'false' },
    ]) {
      body = value;
      await expect(client.read('u1')).rejects.toMatchObject({
        code: 'CONSENT_UNAVAILABLE',
        outcome: 'retry',
      });
    }
    status = 503;
    await expect(client.read('u1')).rejects.toMatchObject({
      code: 'CONSENT_UNAVAILABLE',
    });
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
