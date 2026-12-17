import 'reflect-metadata';
import { database } from '@papers/server';
import { cleanupCourseDrafts } from './service.js';
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--watch'))
    throw Error('Use --watch or no arguments');
  const db = database('document');
  let stopped = false;
  process.once('SIGTERM', () => {
    stopped = true;
  });
  process.once('SIGINT', () => {
    stopped = true;
  });
  try {
    do {
      try {
        while (!stopped && (await cleanupCourseDrafts(db)) === 100) {
          /* bounded batches */
        }
      } catch (error) {
        if (!args.includes('--watch')) throw error;
        console.error('Course draft cleanup deferred');
      }
      if (!args.includes('--watch')) break;
      // DEFAULT: expire on access at 24h; remove preview content within the next minute.
      for (let i = 0; i < 60 && !stopped; i++) await delay(1000);
    } while (!stopped);
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('Course draft cleanup failed');
  process.exitCode = 1;
});
