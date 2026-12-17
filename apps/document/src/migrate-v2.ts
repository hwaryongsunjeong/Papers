import { database, migrate } from '@papers/server';
import { resolve } from 'node:path';
migrate(
  database('document'),
  resolve(import.meta.dirname, '../migrations-v2'),
).catch(() => {
  console.error(
    'Document v2 migration failed; inspect unapplied DDL before retrying.',
  );
  process.exitCode = 1;
});
