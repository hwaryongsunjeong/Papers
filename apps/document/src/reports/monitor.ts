import { rows, type Sql } from '@papers/server';

type Pending = {
  kind: 'lms_course' | 'lms_summary' | 'lms_parent';
  queued: number;
  running: number;
  retrying: number;
  expired_leases: number;
  oldest_due_seconds: number;
};

// DEFAULT: flag a queued job that has been eligible for two lease periods.
export function queueHealth(pending: Pending[]) {
  return (['course', 'learning'] as const).map((lane) => {
    const jobs = pending.filter(
      (job) => (job.kind === 'lms_course') === (lane === 'course'),
    );
    const count = (key: Exclude<keyof Pending, 'kind'>) =>
      jobs.reduce((total, job) => total + Number(job[key]), 0);
    const queued = count('queued');
    const running = count('running');
    const expired = count('expired_leases');
    const oldest = Math.max(0, ...jobs.map((job) => job.oldest_due_seconds));
    return {
      event: 'automatic_report_queue',
      lane,
      queued,
      running,
      retrying: count('retrying'),
      expired_leases: expired,
      oldest_due_seconds: oldest,
      full: queued + running >= automaticReportCapacity,
      delayed: expired > 0 || oldest >= 120,
    };
  });
}

export const automaticReportCapacity = 12;

export async function reportQueueHealth(db: Sql) {
  const pending = await rows<Pending>(
    db,
    `SELECT /*+ MAX_EXECUTION_TIME(5000) */ kind,
       COUNT(IF(state='queued',1,NULL)) queued,
       COUNT(IF(state='running',1,NULL)) running,
       COUNT(IF(state='queued' AND attempts>0,1,NULL)) retrying,
       COUNT(IF(state='running' AND available_at<=UTC_TIMESTAMP(3),1,NULL)) expired_leases,
       MAX(IF(state='queued' AND available_at<=UTC_TIMESTAMP(3),
         TIMESTAMPDIFF(SECOND,available_at,UTC_TIMESTAMP(3)),0)) oldest_due_seconds
     FROM document_automatic_report
     WHERE state IN ('queued','running') GROUP BY kind`,
  );
  const samples = queueHealth(pending);
  for (const sample of samples) {
    const line = JSON.stringify(sample);
    if (sample.full || sample.delayed) console.warn(line);
    else console.log(line);
  }
  return samples;
}
