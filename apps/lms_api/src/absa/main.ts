import { setTimeout as sleep } from 'node:timers/promises';
import { database } from '@papers/server';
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
  try {
    while (!stop.signal.aborted) {
      let status = 'unavailable';
      try {
        status = await processReview(db, analyze);
      } catch {
        console.error('ABSA database or queue error');
      }
      if (status !== 'idle')
        console.log(JSON.stringify({ event: 'lms_absa', status }));
      await sleep(status === 'unavailable' ? 60000 : 2000, undefined, {
        signal: stop.signal,
      }).catch(() => undefined);
    }
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('ABSA worker startup failed');
  process.exitCode = 1;
});
