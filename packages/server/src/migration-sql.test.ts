import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { migrationStatements } from './migration-sql.js';
describe('migration SQL boundaries', () => {
  it('executes 013 as one CREATE despite its comment semicolon', () => {
    const sql = readFileSync(
      new URL(
        '../../../apps/document/migrations-v2/013_work_note_checks.sql',
        import.meta.url,
      ),
      'utf8',
    );
    const statements = migrationStatements(sql);
    expect(statements).toHaveLength(1);
    expect(statements[0]).toMatch(/^CREATE TABLE work_note_check/);
  });
  it('preserves quoted semicolons, escapes and comment-like text', () => {
    const insert =
      "INSERT INTO t VALUES ('a;--x', 'it''s;ok', 'a\\\';b', `a;b`)";
    expect(
      migrationStatements(
        '-- header;\n' + insert + '; /* ignored; */ SELECT 1; # end;',
      ),
    ).toEqual([insert, 'SELECT 1']);
  });
  it('rejects incomplete SQL and executable comments before execution', () => {
    for (const sql of ["SELECT 'oops", 'SELECT 1; /* open', '/*! SET x=1 */']) {
      expect(() => migrationStatements(sql)).toThrow();
    }
  });
});
