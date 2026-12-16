import { database } from '@papers/server';
import { LearningAggregator } from './aggregate.js';
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--watch'))
    throw new Error('Use --watch or no arguments');
  const db = database('document');
  const aggregator = new LearningAggregator(db);
  let stopped = false;
  process.once('SIGTERM', () => {
    stopped = true;
  });
  process.once('SIGINT', () => {
    stopped = true;
  });
  const run = (scheduled = false) =>
    aggregator.run(
      new Date(),
      process.env.DOCUMENT_LEARNING_TERM_START,
      process.env.DOCUMENT_LEARNING_TERM_END,
      scheduled,
    );
  try {
    if (!args.includes('--watch')) {
      console.log('Learning aggregation:', await run());
      return;
    }
    while (!stopped) {
      const kstHour = new Date(Date.now() + 9 * 3600000).getUTCHours();
      if (kstHour >= 9)
        try {
          const result = await run(true);
          if (result !== 'current')
            console.log('Learning aggregation:', result);
        } catch {
          console.error(
            'Learning aggregation failed; previous snapshot retained',
          );
        }
      // DEFAULT: check each minute; interrupt promptly for graceful shutdown.
      for (let i = 0; i < 60 && !stopped; i++) await delay(1000);
    }
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Learning aggregation failed; check runtime and reference data',
  );
  process.exitCode = 1;
});
