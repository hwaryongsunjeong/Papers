import { database, migrate } from '@papers/server';
import { resolve } from 'node:path';
migrate(
  database('identity'),
  resolve(import.meta.dirname, '../migrations'),
).catch((error: unknown) => {
  console.error(
    (error as { code?: string }).code ??
      (error instanceof Error ? error.name : 'UnknownError'),
  );
  console.error(
    'Migration failed; no rollback was assumed. Repair the unapplied DDL before retrying.',
  );
  process.exitCode = 1;
});
