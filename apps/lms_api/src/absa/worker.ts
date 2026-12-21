import { database, rows, write, transaction } from '@papers/server';
import { enqueueReview, type ReviewRow } from '../reviews.js';
import {
  GatewayUnavailable,
  modelName,
  promptVersion,
  type Analyze,
} from './model.js';

type Pool = ReturnType<typeof database>;
type Job = Pick<ReviewRow, 'review_id' | 'text_version' | 'text'> & {
  analysis_attempts: number;
};
const maxAttempts = 3;
export async function processReview(pool: Pool, analyze: Analyze) {
  const conn = await pool.getConnection();
  let locked = false;
  try {
    // Same MySQL instance and GPU as Document. No transaction during inference.
    const [slot] = await rows<{ acquired: number }>(
      conn,
      "SELECT GET_LOCK('document:course-report:model',0) acquired",
    );
    if (slot.acquired !== 1) return 'idle';
    locked = true;
    const [job] = await rows<Job>(
      conn,
      `SELECT review_id,text_version,text,analysis_attempts FROM course_review
      WHERE analysis_status='pending' AND analysis_due_at<=UTC_TIMESTAMP(3) ORDER BY analysis_due_at,review_id LIMIT 1`,
    );
    if (!job) return 'idle';
    const claim = await write(
      conn,
      `UPDATE course_review SET analysis_due_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND),analysis_attempts=LEAST(analysis_attempts+1,${maxAttempts + 1})
      WHERE review_id=? AND text_version=? AND analysis_status='pending' AND analysis_attempts=?`,
      [job.review_id, job.text_version, job.analysis_attempts],
    );
    if (!claim.affectedRows) return 'obsolete';
    const attempt = Math.min(job.analysis_attempts + 1, maxAttempts + 1);
    let result: Awaited<ReturnType<Analyze>> | undefined;
    let unavailable = false;
    if (attempt <= maxAttempts) {
      try {
        result = await analyze(job.text, attempt === 2);
      } catch (error) {
        unavailable = error instanceof GatewayUnavailable;
      }
    }
    return await transaction(pool, async (db) => {
      const [current] = await rows<
        ReviewRow & { analysis_attempts: number; analysis_status: string }
      >(db, 'SELECT * FROM course_review WHERE review_id=? FOR UPDATE', [
        job.review_id,
      ]);
      if (
        !current ||
        current.text_version !== job.text_version ||
        current.analysis_attempts !== attempt ||
        current.analysis_status !== 'pending'
      )
        return 'obsolete';
      if (unavailable || (!result && attempt < maxAttempts)) {
        await write(
          db,
          'UPDATE course_review SET analysis_attempts=?,analysis_due_at=DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? SECOND) WHERE review_id=?',
          [
            unavailable ? attempt - 1 : attempt,
            unavailable ? 60 : attempt * 30,
            job.review_id,
          ],
        );
        return unavailable ? 'unavailable' : 'retry';
      }
      const analysis = {
        status: result ? 'completed' : 'failed',
        sentiment: result?.sentiment ?? null,
        // DEFAULT: ordinal polarity only, not model confidence.
        sentiment_score: result
          ? { negative: -1, neutral: 0, positive: 1 }[result.sentiment]
          : null,
        model_name: modelName,
        model_version: promptVersion,
        analyzed_at: result ? new Date().toISOString() : null,
      };
      const mentions =
        result?.mentions.map((m) => ({ ...m, content_id: null })) ?? [];
      await write(
        db,
        'UPDATE course_review SET analysis=?,mentions=?,version=version+1,analysis_revisions=analysis_revisions+1 WHERE review_id=?',
        [JSON.stringify(analysis), JSON.stringify(mentions), job.review_id],
      );
      await enqueueReview(db, {
        ...current,
        version: current.version + 1,
        analysis,
        mentions,
      });
      return analysis.status;
    });
  } finally {
    try {
      if (locked)
        await conn.query("SELECT RELEASE_LOCK('document:course-report:model')");
    } catch {
      conn.destroy();
    } finally {
      conn.release();
    }
  }
}
