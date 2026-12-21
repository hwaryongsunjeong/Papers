import { existsSync } from 'node:fs';
import { database, migrate } from '@papers/server';
import { resolve } from 'node:path';

const directory = resolve(import.meta.dirname, '../migrations-legacy');
if (process.env.NODE_ENV === 'production' || !existsSync(directory)) {
  throw new Error(
    'Legacy migrations require a local checkout. For v8 use migrate:v2.',
  );
}
migrate(database('document'), directory).catch((error: unknown) => {
  console.error(
    (error as { code?: string }).code ??
      (error instanceof Error ? error.name : 'UnknownError'),
  );
  console.error(
    'Migration failed; no rollback was assumed. Repair the unapplied DDL before retrying.',
  );
  process.exitCode = 1;
});
