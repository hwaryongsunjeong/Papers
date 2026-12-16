import { database, migrate } from '@papers/server';
import { resolve } from 'node:path';
migrate(
  database('identity'),
  resolve(import.meta.dirname, '../migrations-v2'),
).catch(() => {
  console.error(
    'Identity v2 migration failed. Inspect unapplied DDL before retrying.',
  );
  process.exitCode = 1;
});
