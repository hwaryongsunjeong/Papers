import { database } from '@papers/server';
import { LearningRestorer } from './receiver.js';
import { options, recover } from './recover.js';

async function main() {
  const opts = options(process.argv.slice(2));
  const db = opts.apply ? database('document') : undefined;
  try {
    const stats = await recover(
      process.env.LMS_INTERNAL_URL ?? '',
      process.env.LMS_DOCUMENT_TOKEN ?? '',
      opts,
      db ? new LearningRestorer(db) : undefined,
    );
    console.log(JSON.stringify(stats));
  } finally {
    await db?.end();
  }
}
main().catch((error: unknown) => {
  const code =
    error instanceof Error &&
    /^(LMS_HTTP_\d{3}|EMPTY_REFERENCE|EMPTY_PAGE|CURSOR_LOOP|INCOMPLETE_DETAIL|LOG_CONTENT_CONFLICT|REFERENCE_CONTENT_CONFLICT)$/.test(
      error.message,
    )
      ? error.message
      : 'RECOVERY_FAILED';
  console.error(JSON.stringify({ code }));
  process.exitCode = 1;
});
