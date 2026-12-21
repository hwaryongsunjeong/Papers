import { database, safeDiagnosticCode } from '@papers/server';
import { ReferenceSyncError, syncReferences } from './sync-reference.js';
const db = database('lms');
try {
  const args = process.argv.slice(2);
  if (args[0] === '--') args.shift();
  if (args.length && (args.length !== 1 || args[0] !== '--apply-removals'))
    throw new ReferenceSyncError('INVALID_ARGUMENTS');
  console.log(
    'Reference events queued:',
    await syncReferences(db, args.length === 1, (candidates) => {
      console.log('Removal candidates:', candidates.length);
      for (const row of candidates) console.log(row.entity_kind, row.entity_id);
    }),
  );
} catch (error) {
  console.error(
    'Reference synchronization failed; transaction rolled back',
    error instanceof ReferenceSyncError
      ? error.message
      : safeDiagnosticCode(
          typeof error === 'object' && error !== null && 'code' in error
            ? error.code
            : undefined,
        ),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
