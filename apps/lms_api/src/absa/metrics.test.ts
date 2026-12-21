import { once } from 'node:events';
import { it, expect } from 'vitest';
import { workerMonitor } from './metrics.js';
it('exposes a cached numeric snapshot and resets the outage timer on recovery', async () => {
  const { server, publish } = workerMonitor();
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw Error('missing test port');
    const url = 'http://127.0.0.1:' + addr.port;
    const scrape = async () => (await fetch(url + '/metrics')).text();
    expect(await scrape()).toBe('');
    expect((await fetch(url + '/metrics?text=private')).status).toBe(404);
    const snapshot = {
      pending: 1,
      failed: 0,
      due: 0,
      overdue_seconds: 0,
      delayed: false,
      seconds: 60,
      counts: { unavailable: 1, private: 1 },
      terminal_per_minute: 0,
      success_rate: null,
      mean_attempt_ms: 400,
    };
    publish(snapshot, 100);
    publish(snapshot, 400);
    const text = await scrape();
    expect(text).toContain('lms_absa_gateway_unavailable_seconds 300\n');
    expect(text).toContain('lms_absa_mean_attempt_seconds 0.4\n');
    expect(text).not.toMatch(/private|success_ratio/);
    publish({ ...snapshot, counts: { completed: 1 }, success_rate: 1 }, 460);
    expect(await scrape()).toContain(
      'lms_absa_gateway_unavailable_seconds 0\n',
    );
    expect(await scrape()).toContain('lms_absa_success_ratio 1\n');
  } finally {
    server.close();
  }
});
