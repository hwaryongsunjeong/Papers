import { database } from '@papers/server';
import { queueHealth, requeue } from './operations.js';

async function run([command, source, apply, ...targets]: string[]) {
  const db = database('lms');
  try {
    if (command === 'status' && source === undefined) {
      const health = await queueHealth(db);
      console.log(JSON.stringify(health));
      if (health.failed || health.delayed) process.exitCode = 2;
    } else if (
      command === 'retry' &&
      source &&
      (apply === undefined || (apply === '--apply' && targets.length))
    ) {
      const result = await requeue(db, source, targets);
      console.log(
        JSON.stringify(
          Array.isArray(result)
            ? { preview: result.map((r) => r.review_id + ':' + r.version) }
            : result,
        ),
      );
    } else throw Error('invalid args');
  } finally {
    await db.end();
  }
}
run(process.argv.slice(2)).catch(() => {
  console.error(
    'ABSA operation failed. Check DB, source version and current targets. Usage: status | retry failed|OLD_VERSION [--apply UUID:VERSION ...]',
  );
  process.exitCode = 1;
});
