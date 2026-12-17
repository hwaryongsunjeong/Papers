import { database, safeDiagnosticCode } from '@papers/server';
import { syncReferences } from './sync-reference.js';
const db = database('lms');
try {
  console.log('Reference events queued:', await syncReferences(db));
} catch (error) {
  console.error(
    'Reference synchronization failed; transaction rolled back',
    safeDiagnosticCode(
      typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : undefined,
    ),
  );
  process.exitCode = 1;
} finally {
  await db.end();
}
