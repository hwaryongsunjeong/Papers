import { setTimeout as sleep } from 'node:timers/promises';
import { database } from '@papers/server';
import { queueHealth, WorkerMetrics } from './operations.js';
import { gateway } from './model.js';
import { processReview } from './worker.js';

async function main() {
  const { LMS_ABSA_ENABLED, LMS_ABSA_URL, LMS_ABSA_TOKEN } = process.env;
  if (LMS_ABSA_ENABLED !== 'true' || !LMS_ABSA_URL || !LMS_ABSA_TOKEN)
    throw new Error('Configuration missing');
  const analyze = gateway(LMS_ABSA_URL, LMS_ABSA_TOKEN);
  const db = database('lms');
  const stop = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.once(signal, () => stop.abort());
  let metrics = new WorkerMetrics(),
    since = performance.now();
  try {
    while (!stop.signal.aborted) {
      const start = performance.now();
      let status = 'database_error';
      try {
        status = await processReview(db, analyze);
      } catch {
        console.error('ABSA database or queue error');
      }
      metrics.record(status, performance.now() - start);
      const seconds = (performance.now() - since) / 1000;
      if (seconds >= 60) {
        try {
          console.log(
            JSON.stringify({
              event: 'lms_absa_window',
              ...metrics.snapshot(seconds),
              ...(await queueHealth(db)),
            }),
          );
          metrics = new WorkerMetrics();
          since = performance.now();
        } catch {
          console.error('ABSA queue monitoring failed');
        }
      }
      if (status !== 'idle')
        console.log(JSON.stringify({ event: 'lms_absa', status }));
      await sleep(
        ['database_error', 'unavailable'].includes(status) ? 60000 : 2000,
        undefined,
        {
          signal: stop.signal,
        },
      ).catch(() => undefined);
    }
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('ABSA worker startup failed');
  process.exitCode = 1;
});
