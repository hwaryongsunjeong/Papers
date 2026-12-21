import { readFileSync } from 'node:fs';
import { rows, type Sql } from '@papers/server';

const MiB = 1024 * 1024;
export function memoryLimit(
  read = (path: string) => readFileSync(path, 'utf8'),
  fallback = process.env.DOCUMENT_COURSE_AGGREGATOR_MEMORY_LIMIT_MB,
) {
  for (const path of [
    '/sys/fs/cgroup/memory.max',
    '/sys/fs/cgroup/memory/memory.limit_in_bytes',
  ]) {
    try {
      const bytes = Number(read(path));
      // v2 "max" and the v1 unlimited sentinel aren't usable budgets.
      if (Number.isSafeInteger(bytes) && bytes > 0) return bytes / MiB;
    } catch {
      continue;
    }
  }
  return positive(Number(fallback), 512);
}
function positive(n: number, fallback: number) {
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}
export type Options = {
  pageSize?: number;
  sourceLimit?: number;
  limitMB?: number;
  rss?: () => number;
  emit?: (entry: object) => void;
};
const counts = () => ({
  logs: 0,
  details: 0,
  reviews: 0,
  completions: 0,
  references: 0,
});
type Source = keyof ReturnType<typeof counts>;
const codes = new Set([
  'COURSE_MEMORY_GUARD',
  'COURSE_REFERENCE_INCOMPLETE',
  'COURSE_QUESTION_REFERENCE_INCOMPLETE',
  'COURSE_DURATION_TOO_LARGE',
  'STALE_NEWER_SNAPSHOT',
  ...Object.keys(counts()).map((s) => 'COURSE_SOURCE_LIMIT:' + s),
]);
export class CourseRun {
  readonly rows = counts();
  readonly limitMB: number;
  readonly sourceLimit: number;
  readonly pageSize: number;
  private peak = 0;
  courses = 0;
  constructor(private readonly options: Options = {}) {
    this.limitMB = options.limitMB ?? memoryLimit();
    this.sourceLimit = positive(
      options.sourceLimit ?? Number(process.env.DOCUMENT_COURSE_SOURCE_LIMIT),
      300000,
    );
    this.pageSize = positive(options.pageSize ?? 5000, 5000);
  }
  check() {
    this.peak = Math.max(
      this.peak,
      (this.options.rss ?? process.memoryUsage.rss)() / MiB,
    );
    if (this.peak > this.limitMB * 0.8) throw Error('COURSE_MEMORY_GUARD');
  }
  report(
    status: 'refreshed' | 'busy' | 'failed',
    duration_ms: number,
    consecutive_failures: number,
    error?: unknown,
  ) {
    const triggers = [];
    if (this.rows.logs >= 250000) triggers.push('logs');
    if (duration_ms >= 60000) triggers.push('duration');
    if (this.peak >= this.limitMB * 0.7) triggers.push('rss');
    const code =
      error instanceof Error && codes.has(error.message)
        ? error.message
        : 'DB_ERROR';
    return {
      event: 'course_aggregation',
      status,
      error_code: status === 'failed' ? code : null,
      duration_ms,
      rows: this.rows,
      courses: this.courses,
      peak_rss_mb: Math.ceil(this.peak),
      heap_mb: Math.ceil(process.memoryUsage().heapUsed / MiB),
      limit_mb: this.limitMB,
      consecutive_failures,
      ...(triggers.length ? { level: 'warn', capacity_trigger: triggers } : {}),
    };
  }
}

// Identifiers and SQL fragments come only from the fixed source definitions.
// Composite keys use an expanded range so MySQL can seek into the primary key.
export async function readPages<T extends object>(
  db: Sql,
  run: CourseRun,
  source: Source,
  sql: string,
  keys: [string] | [string, string],
  visit: (row: T) => void,
  args: string[] = [],
) {
  let cursor: string[] = [];
  const [first, second] = keys;
  const after = second
    ? `(${first}>? OR (${first}=? AND ${second}>?))`
    : `${first}>?`;
  const value = (r: T, key: string) =>
    String(r[key.split('.').at(-1)! as keyof T]);
  while (true) {
    const size = Math.min(run.pageSize, run.sourceLimit - run.rows[source] + 1);
    const page = await rows<T>(
      db,
      sql +
        (cursor.length ? ' AND ' + after : '') +
        ' ORDER BY ' +
        keys.join(',') +
        ' LIMIT ' +
        size,
      [...args, ...cursor],
    );
    run.rows[source] += page.length;
    run.check();
    if (run.rows[source] > run.sourceLimit)
      throw Error('COURSE_SOURCE_LIMIT:' + source);
    for (const row of page) visit(row);
    run.check();
    if (page.length < size) return;
    const last = page[page.length - 1];
    const id = value(last, first);
    cursor = second ? [id, id, value(last, second)] : [id];
  }
}
