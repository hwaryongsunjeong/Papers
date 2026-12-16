import { database, migrate } from '@papers/server';
import { resolve } from 'node:path';
migrate(database('lms'), resolve(import.meta.dirname, '../migrations')).catch(
  () => {
    console.error(
      'LMS migration failed; inspect unapplied DDL before retrying.',
    );
    process.exitCode = 1;
  },
);
