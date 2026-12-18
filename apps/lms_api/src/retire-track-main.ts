import { database, safeDiagnosticCode } from '@papers/server';
import { lmsIdSchema } from '@papers/schemas';
import { ReferenceSyncError, retireTrack } from './sync-reference.js';
const db = database('lms');
try {
  const args = process.argv.slice(2);
  if (args[0] === '--') args.shift();
  const id = lmsIdSchema.safeParse(args[0]);
  if (
    !id.success ||
    args.length > 2 ||
    (args.length === 2 && args[1] !== '--restore')
  ) {
    console.error('Usage: retire:track -- <track_id> [--restore]');
    process.exitCode = 1;
  } else
    console.log(
      'Reference events queued:',
      Number(await retireTrack(db, id.data, args.length === 2)),
    );
} catch (error) {
  console.error(
    'Track update failed',
    error instanceof ReferenceSyncError
      ? error.message
      : safeDiagnosticCode(
          error instanceof Error && 'code' in error ? error.code : undefined,
        ),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
