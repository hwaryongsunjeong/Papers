import { database } from '@papers/server';
import { CourseAggregator } from './aggregate.js';
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--watch'))
    throw Error('Use --watch or no arguments');
  const db = database('document'),
    aggregator = new CourseAggregator(db);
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
        console.log(
          'Course aggregation:',
          await aggregator.run(
            new Date(),
            process.env.DOCUMENT_LEARNING_TERM_START,
            process.env.DOCUMENT_LEARNING_TERM_END,
          ),
        );
      } catch (error) {
        if (!args.includes('--watch')) throw error;
        console.error('Course aggregation failed; previous snapshot retained');
      }
      if (!args.includes('--watch')) break;
      // DEFAULT: re-read every 10 minutes to include late detail/analysis arrivals for the same cutoff.
      for (let i = 0; i < 600 && !stopped; i++) await delay(1000);
    } while (!stopped);
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error('Course aggregation failed; check runtime and source data');
  process.exitCode = 1;
});
