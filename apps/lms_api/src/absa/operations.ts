import { database, rows, transaction, write } from '@papers/server';
import { z } from 'zod';
import { enqueueReview, pending, type ReviewRow } from '../reviews.js';
import { promptVersion } from './model.js';

type Pool = ReturnType<typeof database>;
// DEFAULT: alert after 15 minutes past the scheduled retry, excluding leases.
export async function queueHealth(db: Pool) {
  const [r] = await rows<{
    pending: number;
    failed: number;
    due: number;
    overdue_seconds: number;
  }>(
    db,
    `
 SELECT COUNT(*) pending, COUNT(IF(analysis_due_at<=UTC_TIMESTAMP(3),1,NULL)) due,
 GREATEST(0,COALESCE(TIMESTAMPDIFF(SECOND, MIN(analysis_due_at),UTC_TIMESTAMP(3)),0)) overdue_seconds,
 (SELECT COUNT(*) FROM course_review WHERE analysis_status='failed') failed
 FROM course_review WHERE analysis_status='pending'`,
  );
  return { ...r, delayed: r.overdue_seconds >= 900 };
}

const target = z.tuple([
  z.uuid(),
  z
    .string()
    .regex(/^[1-9]\d{0,9}$/)
    .transform(Number),
]);
export async function requeue(db: Pool, source: string, targets: string[]) {
  const failed = source === 'failed';
  const versionNumber = (v: string) =>
    Number(/^absa-v(0|[1-9]\d{0,8})$/.exec(v)?.[1]);
  if (!failed && !(versionNumber(source) < versionNumber(promptVersion)))
    throw Error('invalid source');
  const where = failed
    ? "analysis_status='failed'"
    : "analysis_status='completed' AND CAST(analysis->>'$.model_version' AS BINARY)=?";
  const args = failed ? [] : [source];
  if (!targets.length)
    return rows<{ review_id: string; version: number }>(
      db,
      `SELECT review_id,version FROM course_review WHERE ${where} ORDER BY review_id LIMIT 50`,
      args,
    );
  const ids = z
    .array(target)
    .max(50)
    .parse(targets.map((t) => t.split(':')))
    .sort(([a], [b]) => a.localeCompare(b));
  return transaction(db, async (conn) => {
    for (const [id, version] of ids) {
      const [row] = await rows<ReviewRow>(
        conn,
        `SELECT * FROM course_review WHERE review_id=? AND version=? AND ${where} FOR UPDATE`,
        [id, version, ...args],
      );
      if (!row) throw Error('target changed');
      await write(
        conn,
        `UPDATE course_review SET analysis=?,mentions=JSON_ARRAY(),analysis_attempts=0,analysis_due_at=UTC_TIMESTAMP(3),
 version=version+1,analysis_revisions=analysis_revisions+1 WHERE review_id=?`,
        [JSON.stringify(pending), id],
      );
      await enqueueReview(conn, {
        ...row,
        analysis: pending,
        mentions: [],
        version: version + 1,
      });
    }
    return { queued: ids.length };
  });
}

export class WorkerMetrics {
  private counts: Record<string, number> = {};
  private elapsed = 0;
  private attempts = 0;
  record(status: string, ms: number) {
    if (status === 'idle') return;
    this.counts[status] = (this.counts[status] ?? 0) + 1;
    this.elapsed += ms;
    this.attempts++;
  }
  snapshot(seconds: number) {
    const completed = this.counts.completed ?? 0;
    const terminal = completed + (this.counts.failed ?? 0);
    return {
      seconds,
      counts: this.counts,
      terminal_per_minute: (terminal * 60) / seconds,
      success_rate: terminal ? completed / terminal : null,
      mean_attempt_ms: this.attempts
        ? Math.round(this.elapsed / this.attempts)
        : null,
    };
  }
}
