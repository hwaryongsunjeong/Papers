import { once } from 'node:events';
import { expect, it } from 'vitest';
import { reportMetrics } from './metrics.js';
import { queueHealth } from './monitor.js';

it('serves only cached numeric samples and keeps the last successful time', async () => {
  const metrics = reportMetrics();
  metrics.server.listen(0, '127.0.0.1');
  await once(metrics.server, 'listening');
  try {
    const address = metrics.server.address();
    if (!address || typeof address === 'string')
      throw new Error('Missing port');
    const url = `http://127.0.0.1:${address.port}/metrics`;
    expect((await fetch(url + '/other')).status).toBe(404);
    expect((await fetch(url, { method: 'POST' })).status).toBe(404);
    expect((await fetch(url)).status).toBe(503);
    const samples = queueHealth([]);
    samples[0].delayed = true;
    metrics.publish(samples, 100);
    metrics.failed('learning', 101);
    const body = await (await fetch(url)).text();
    expect(body).toContain(
      'document_report_last_snapshot_timestamp_seconds 100',
    );
    expect(body).toContain('document_report_delayed{lane="course"} 1');
    expect(body).toContain('document_report_delayed{lane="learning"} 0');
    expect(body).toContain('failure_timestamp_seconds{lane="learning"} 101');
    metrics.publish(queueHealth([]), 160);
    const next = await (await fetch(url)).text();
    expect(next).toContain('failure_timestamp_seconds{lane="learning"} 101');
    expect(next).toContain('document_report_delayed{lane="course"} 0');
  } finally {
    metrics.server.close();
    metrics.server.closeAllConnections();
  }
});
