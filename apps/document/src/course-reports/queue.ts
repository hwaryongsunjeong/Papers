import {
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { database, rows, write, transaction } from '@papers/server';
import { courseReportDataSchema } from '@papers/schemas';
import {
  CourseSentenceGenerator,
  evidenceFor,
  modelEvidenceIds,
} from './generator.js';
import { renderCourseReport } from './render.js';

export const courseJobSnapshot = courseReportDataSchema.shape.data.pick({
  analytics: true,
  improvements: true,
});
type Pool = ReturnType<typeof database>;
type Job = { id: string; snapshot: unknown; attempts: number };
type Result =
  | { action: 'retry' }
  | { action: 'failed'; code: 'GENERATION_FAILED' | 'REPORT_TOO_LARGE' }
  | {
      action: 'ready';
      title: string;
      report: string;
      body: string;
      model: string | null;
    };

// DEFAULT: one retry for a transient gateway error or an interrupted worker.
const maxAttempts = 2;

export async function generateCourse(
  job: Job,
  generator: CourseSentenceGenerator,
): Promise<Result> {
  if (job.attempts > maxAttempts)
    return { action: 'failed', code: 'GENERATION_FAILED' };
  const { analytics, improvements } = courseJobSnapshot.parse(
    typeof job.snapshot === 'string' ? JSON.parse(job.snapshot) : job.snapshot,
  );
  const evidence = evidenceFor(analytics);
  const sentences = await generator.generate(
    evidence,
    modelEvidenceIds(analytics),
  );
  if (
    'retryable' in sentences &&
    sentences.retryable &&
    job.attempts < maxAttempts
  )
    return { action: 'retry' };
  const generated = new Date().toISOString();
  const report = courseReportDataSchema.parse({
    kind: 'lms_course',
    version: 1,
    data: {
      generated_at: generated,
      text_source: sentences.source,
      analytics,
      evidence,
      insights: sentences.insights,
      improvements,
    },
  });
  const text = JSON.stringify(report);
  if (Buffer.byteLength(text) > 600000)
    return { action: 'failed', code: 'REPORT_TOO_LARGE' };
  try {
    const date = new Date(Date.parse(generated) + 9 * 3600000)
      .toISOString()
      .slice(0, 10);
    return {
      action: 'ready',
      title: `과목 분석 리포트 — ${analytics.course.title.slice(0, 80)} (${date})`,
      report: text,
      body: JSON.stringify(renderCourseReport(report)),
      model: sentences.model,
    };
  } catch {
    return { action: 'failed', code: 'REPORT_TOO_LARGE' };
  }
}

async function finish(pool: Pool, job: Job, result: Result) {
  return transaction(pool, async (tx) => {
    // Receipt first, as in confirmation and expiry. A disconnected lock owner
    // must never overwrite an attempt claimed by another replica.
    const [receipt] = await rows<{
      expired: number;
      document_id: string | null;
    }>(
      tx,
      'SELECT expires_at<=UTC_TIMESTAMP(3) expired,document_id FROM document_course_report_receipt WHERE id=? FOR UPDATE',
      [job.id],
    );
    const [current] = await rows<{ attempts: number }>(
      tx,
      "SELECT attempts FROM document_course_report_job WHERE id=? AND state='running' FOR UPDATE",
      [job.id],
    );
    if (
      !receipt ||
      receipt.document_id ||
      receipt.expired ||
      current?.attempts !== job.attempts
    )
      return 'obsolete';
    if (result.action === 'retry') {
      await write(
        tx,
        "UPDATE document_course_report_job SET state='queued',available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 5 SECOND) WHERE id=?",
        [job.id],
      );
    } else if (result.action === 'failed') {
      await write(
        tx,
        "UPDATE document_course_report_job SET state='failed',snapshot=NULL,error_code=? WHERE id=?",
        [result.code, job.id],
      );
      await write(
        tx,
        'UPDATE document_course_report_receipt SET reuse_key=NULL WHERE id=?',
        [job.id],
      );
    } else {
      await write(
        tx,
        'INSERT INTO document_course_report_draft(id,title,report_data,body_blocks,generator_model,sentence_generated_at) VALUES(?,?,?,?,?,UTC_TIMESTAMP(3))',
        [job.id, result.title, result.report, result.body, result.model],
      );
      await write(tx, 'DELETE FROM document_course_report_job WHERE id=?', [
        job.id,
      ]);
    }
    return result.action;
  });
}

export async function processCourseReport(
  pool: Pool,
  generator: CourseSentenceGenerator,
) {
  const conn = await pool.getConnection();
  let locked = false;
  try {
    // Same name as the previous synchronous path, including during rollouts.
    const [slot] = await rows<{ acquired: number }>(
      conn,
      "SELECT GET_LOCK('document:course-report:model',0) acquired",
    );
    if (slot.acquired !== 1) return 'idle';
    locked = true;
    const [job] = await rows<Job>(
      conn,
      `SELECT j.id,j.attempts,j.snapshot FROM document_course_report_job j
       JOIN document_course_report_receipt r ON r.id=j.id
       WHERE j.state IN ('queued','running') AND j.available_at<=UTC_TIMESTAMP(3)
       AND r.expires_at>UTC_TIMESTAMP(3) AND r.document_id IS NULL
       ORDER BY j.available_at,j.created_at,j.id LIMIT 1`,
    );
    if (!job) return 'idle';
    // DEFAULT: reclaim after 60s, beyond the 30s request deadline.
    const claimed = await write(
      conn,
      "UPDATE document_course_report_job SET state='running',attempts=attempts+1,available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND) WHERE id=? AND attempts=?",
      [job.id, job.attempts],
    );
    if (!claimed.affectedRows) return 'obsolete';
    job.attempts++;
    let result: Result;
    try {
      result = await generateCourse(job, generator);
    } catch {
      result =
        job.attempts < maxAttempts
          ? { action: 'retry' }
          : { action: 'failed', code: 'GENERATION_FAILED' };
    }
    return await finish(pool, job, result);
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

// Run independently of HTTP requests, with a separate pool so the worker
// can finish its current write while Nest shuts down the API's providers.
@Injectable()
export class CourseReportWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly stop = new AbortController();
  private loop?: Promise<void>;
  constructor(private readonly generator: CourseSentenceGenerator) {}
  onApplicationBootstrap() {
    this.loop = this.run();
  }
  async onModuleDestroy() {
    this.stop.abort();
    await this.loop;
  }
  private async run() {
    const db = database('document');
    const { signal } = this.stop;
    try {
      while (!signal.aborted) {
        try {
          const status = await processCourseReport(db, this.generator);
          if (status !== 'idle') {
            console.log('Course report job:', status);
            continue;
          }
        } catch {
          console.error('Course report queue unavailable, retrying');
        }
        await sleep(2000, undefined, { signal }).catch(() => undefined);
      }
    } finally {
      await db.end();
    }
  }
}
