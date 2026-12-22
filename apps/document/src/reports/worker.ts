import { reportMetrics } from './metrics.js';
import { reportQueueHealth } from './monitor.js';
import {
  Injectable,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { setTimeout as sleep } from 'node:timers/promises';
import { database, rows, transaction, write } from '@papers/server';
import {
  learningReportDataSchema,
  type AutomaticReportRequest,
} from '@papers/schemas';
import { CourseSentenceGenerator } from '../course-reports/generator.js';
import { generateCourse } from '../course-reports/queue.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { IdentityV2 } from '../v2/identity.js';
import { renderReport } from './render.js';
import { insertReportForReview } from './service.js';

type Pool = ReturnType<typeof database>;
type Job = {
  id: string;
  kind: AutomaticReportRequest['kind'];
  actor_user_id: string;
  attempts: number;
  snapshot: unknown;
};
type Outcome =
  | { action: 'retry' }
  | {
      action: 'failed';
      code: 'GENERATION_FAILED' | 'FORBIDDEN' | 'REPORT_TOO_LARGE';
    }
  | {
      action: 'ready';
      title: string;
      body: string;
      report: string;
      actor: { id: string; name: string };
    };

// DEFAULT: reclaim interrupted attempts after the model and Identity deadlines.
async function claim(pool: Pool, course: boolean) {
  return transaction(pool, async (db) => {
    const [job] = await rows<Job>(
      db,
      `SELECT id,kind,actor_user_id,attempts,snapshot FROM document_automatic_report
      WHERE state IN ('queued','running') AND available_at<=UTC_TIMESTAMP(3) AND (kind='lms_course')=?
      ORDER BY available_at,created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [course],
    );
    if (!job) return;
    await write(
      db,
      `UPDATE document_automatic_report SET state='running', attempts=attempts+1,
      available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND) WHERE id=?`,
      [job.id],
    );
    job.attempts++;
    return job;
  });
}

async function prepare(
  job: Job,
  identity: IdentityV2,
  generator: CourseSentenceGenerator,
): Promise<Outcome> {
  if (job.attempts > 2) return { action: 'failed', code: 'GENERATION_FAILED' };
  const actor = (await identity.people([job.actor_user_id])).find(
    (person) => person.id === job.actor_user_id,
  );
  if (!actor) return { action: 'failed', code: 'FORBIDDEN' };
  try {
    requireLearningAccess(actor);
  } catch {
    return { action: 'failed', code: 'FORBIDDEN' };
  }
  if (job.kind === 'lms_course') {
    const result = await generateCourse(job, generator);
    return result.action === 'ready' ? { ...result, actor } : result;
  }
  const report = learningReportDataSchema.parse(
    typeof job.snapshot === 'string' ? JSON.parse(job.snapshot) : job.snapshot,
  );
  if (report.kind !== job.kind)
    return { action: 'failed', code: 'GENERATION_FAILED' };
  try {
    const { title, body } = renderReport(report);
    return {
      action: 'ready',
      actor,
      title,
      report: JSON.stringify(report),
      body: JSON.stringify({
        version: 1,
        sections: [{ heading: '', blocks: body }],
      }),
    };
  } catch {
    return { action: 'failed', code: 'REPORT_TOO_LARGE' };
  }
}

async function finish(pool: Pool, job: Job, result: Outcome) {
  return transaction(pool, async (db) => {
    const [current] = await rows<{ attempts: number }>(
      db,
      "SELECT attempts FROM document_automatic_report WHERE id=? AND state='running' FOR UPDATE",
      [job.id],
    );
    if (current?.attempts !== job.attempts) return 'obsolete';
    if (result.action === 'retry') {
      await write(
        db,
        "UPDATE document_automatic_report SET state='queued',available_at=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 5 SECOND) WHERE id=?",
        [job.id],
      );
    } else if (result.action === 'failed') {
      await write(
        db,
        "UPDATE document_automatic_report SET state='failed',snapshot=NULL,error_code=? WHERE id=?",
        [result.code, job.id],
      );
    } else {
      // The job UUID is also the document UUID. No separate browser confirmation.
      await insertReportForReview(
        db,
        job.id,
        result.actor,
        job.kind,
        result.title,
        JSON.parse(result.body),
        result.report,
      );
      await write(
        db,
        "UPDATE document_automatic_report SET state='confirmed',snapshot=NULL,document_id=id WHERE id=?",
        [job.id],
      );
    }
    return result.action === 'ready' ? 'confirmed' : result.action;
  });
}

export async function processAutomaticReport(
  pool: Pool,
  course: boolean,
  identity: IdentityV2,
  generator: CourseSentenceGenerator,
) {
  // Share the model lock with the manual draft path during and after rollout.
  const conn = course ? await pool.getConnection() : undefined;
  let locked = false;
  try {
    if (conn) {
      const [slot] = await rows<{ acquired: number }>(
        conn,
        "SELECT GET_LOCK('document:course-report:model',0) acquired",
      );
      if (slot.acquired !== 1) return 'idle';
      locked = true;
    }
    const job = await claim(pool, course);
    if (!job) return 'idle';
    let result: Outcome;
    try {
      result = await prepare(job, identity, generator);
    } catch {
      result =
        job.attempts < 2
          ? { action: 'retry' }
          : { action: 'failed', code: 'GENERATION_FAILED' };
    }
    const status = await finish(pool, job, result);
    const line = JSON.stringify({
      event: 'automatic_report_job',
      kind: job.kind,
      status,
      attempts: job.attempts,
      error_code:
        status === 'failed' && result.action === 'failed' ? result.code : null,
    });
    if (status === 'failed') console.error(line);
    else console.log(line);
    return status;
  } finally {
    try {
      if (locked)
        await conn?.query(
          "SELECT RELEASE_LOCK('document:course-report:model')",
        );
    } catch {
      conn?.destroy();
    } finally {
      conn?.release();
    }
  }
}

@Injectable()
export class AutomaticReportWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly metrics = reportMetrics();
  private readonly stop = new AbortController();
  private loops: Promise<void>[] = [];
  private readonly pool = database('document');
  constructor(
    private readonly identity: IdentityV2,
    private readonly generator: CourseSentenceGenerator,
  ) {}
  onApplicationBootstrap() {
    if (process.env.DOCUMENT_REPORT_METRICS_ENABLED === 'true') {
      this.metrics.server.on('error', () => {
        console.error(JSON.stringify({ event: 'report_metrics_unavailable' }));
      });
      this.metrics.server.listen(9464, '0.0.0.0');
    }
    this.loops = [this.run(true), this.run(false), this.monitor()];
  }
  async onModuleDestroy() {
    this.stop.abort();
    if (this.metrics.server.listening) this.metrics.server.close();
    await Promise.all(this.loops);
    await this.pool.end();
  }
  private async monitor() {
    const { signal } = this.stop;
    while (!signal.aborted) {
      try {
        this.metrics.publish(await reportQueueHealth(this.pool));
      } catch {
        console.error(
          JSON.stringify({ event: 'automatic_report_monitor_unavailable' }),
        );
      }
      await sleep(60_000, undefined, { signal }).catch(() => undefined);
    }
  }
  private async run(course: boolean) {
    const { signal } = this.stop;
    while (!signal.aborted) {
      try {
        const status = await processAutomaticReport(
          this.pool,
          course,
          this.identity,
          this.generator,
        );
        if (status === 'failed') {
          this.metrics.failed(course ? 'course' : 'learning');
        }
        if (status !== 'idle') continue;
      } catch {
        console.error(
          JSON.stringify({
            event: 'automatic_report_worker_unavailable',
            lane: course ? 'course' : 'learning',
          }),
        );
      }
      await sleep(2000, undefined, { signal }).catch(() => undefined);
    }
  }
}
