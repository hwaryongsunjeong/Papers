import { database, rows, write, type Sql } from '@papers/server';
import { lmsReferenceSchema, type LmsReference } from '@papers/schemas';
import { periods, sqlTime, isoTime, type Period } from './period.js';
type Pool = ReturnType<typeof database>;
type Ref = LmsReference['data'];
type Start = { user_id: string; track_id: string; started_at: string };
type Completion = {
  user_id: string;
  track_id: string;
  content_id: string;
  completed_at: string;
};
type User = {
  user_id: string;
  events: number;
  video_views: number;
  quiz_attempts: number;
  score_sum: number;
  score_count: number;
  last_event_at: string;
};
const key = (user: string, track: string) => user + ':' + track;

/** Current curriculum completion percentage; preserve an already observed completion. */
export function progressOf(
  times: string[],
  total: number,
  previous: string | null,
) {
  const sorted = [...times].sort();
  const progress = total
    ? Math.min(100, Math.floor((sorted.length * 100) / total))
    : 0;
  const reached =
    total && sorted.length >= Math.ceil(total * 0.9)
      ? sorted[Math.ceil(total * 0.9) - 1]
      : null;
  const completedAt =
    previous && reached
      ? previous < reached
        ? previous
        : reached
      : (previous ?? reached);
  return { progress, completedAt };
}
export class LearningAggregator {
  constructor(private readonly db: Pool) {}
  async run(
    now = new Date(),
    termStart?: string,
    termEnd?: string,
    scheduled = false,
  ) {
    const ranges = periods(now, termStart, termEnd);
    const cutoff = ranges[0].to;
    const connection = await this.db.getConnection();
    let locked = false;
    try {
      const [lock] = await rows<{ acquired: number }>(
        connection,
        "SELECT GET_LOCK(CONCAT(DATABASE(), ':learning-rollup'),0) AS acquired",
      );
      if (lock.acquired !== 1) return 'busy' as const;
      locked = true;
      await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await connection.beginTransaction();
      try {
        const [existing] = await rows<{ to_at: string }>(
          connection,
          "SELECT to_at FROM document_learning_period WHERE kind='d7'",
        );
        if (existing && isoTime(existing.to_at) > cutoff)
          throw new Error('Cannot replace a newer snapshot');
        if (scheduled && existing && isoTime(existing.to_at) === cutoff) {
          await connection.commit();
          return 'current' as const;
        }
        const refRows = await rows<{
          entity_id: string;
          revision: number;
          payload: unknown;
        }>(
          connection,
          'SELECT entity_id,revision,payload FROM document_lms_reference',
        );
        const refs = refRows.map(
          (r) =>
            lmsReferenceSchema.parse({
              entity_id: r.entity_id,
              revision: r.revision,
              data:
                typeof r.payload === 'string'
                  ? JSON.parse(r.payload)
                  : r.payload,
            }).data,
        );
        const learners = new Map(
          refs
            .filter(
              (r): r is Extract<Ref, { kind: 'learner' }> =>
                r.kind === 'learner',
            )
            .map((r) => [r.user_id, r]),
        );
        const tracks = new Map(
          refs
            .filter(
              (r): r is Extract<Ref, { kind: 'track' }> => r.kind === 'track',
            )
            .map((r) => [r.track_id, r]),
        );
        const contents = refs.filter(
          (r): r is Extract<Ref, { kind: 'content' }> =>
            r.kind === 'content' && r.content_type !== 'track',
        );
        const catalog = new Map(contents.map((c) => [c.content_id, c]));
        const totals = new Map<string, number>();
        for (const c of contents)
          totals.set(c.track_id, (totals.get(c.track_id) ?? 0) + 1);
        const boundary = sqlTime(cutoff);
        const starts = await rows<Start>(
          connection,
          "SELECT user_id,track_id,MIN(event_time) AS started_at FROM document_learning_log WHERE event_name='course_start' AND event_time<? GROUP BY user_id,track_id",
          [boundary],
        );
        const pairs = new Set(starts.map((s) => key(s.user_id, s.track_id)));
        const observed = await rows<{
          user_id: string;
          track_id: string;
          content_id: string;
          content_type: string;
        }>(
          connection,
          'SELECT DISTINCT user_id,track_id,content_id,content_type FROM document_learning_log WHERE event_time<?',
          [boundary],
        );
        for (const o of observed) {
          const content = catalog.get(o.content_id);
          if (
            !learners.has(o.user_id) ||
            !tracks.has(o.track_id) ||
            !pairs.has(key(o.user_id, o.track_id)) ||
            (o.content_type !== 'track' &&
              (!content ||
                content.track_id !== o.track_id ||
                content.content_type !== o.content_type))
          )
            throw new Error('LEARNING_REFERENCE_INCOMPLETE');
        }
        const completed = await rows<Completion>(
          connection,
          "SELECT user_id,track_id,content_id,MIN(event_time) AS completed_at FROM document_learning_log WHERE event_time<? AND ((event_name='video_complete' AND progress_status>=90) OR event_name='quiz_submit') GROUP BY user_id,track_id,content_id",
          [boundary],
        );
        for (const c of completed) {
          if (catalog.get(c.content_id)?.track_id !== c.track_id)
            throw new Error('LEARNING_REFERENCE_INCOMPLETE');
        }
        const times = new Map<string, string[]>();
        for (const c of completed) {
          const k = key(c.user_id, c.track_id);
          times.set(k, [...(times.get(k) ?? []), c.completed_at]);
        }
        const previous = await rows<{
          user_id: string;
          track_id: string;
          completed_at: string;
        }>(
          connection,
          'SELECT user_id,track_id,completed_at FROM document_learning_track_completion WHERE completed_at<?',
          [boundary],
        );
        const sticky = new Map(
          previous.map((r) => [key(r.user_id, r.track_id), r.completed_at]),
        );
        for (const start of starts) {
          if (
            !learners.has(start.user_id) ||
            !tracks.has(start.track_id) ||
            !totals.get(start.track_id)
          )
            throw new Error('LEARNING_REFERENCE_INCOMPLETE');
          const k = key(start.user_id, start.track_id);
          const value = progressOf(
            times.get(k) ?? [],
            totals.get(start.track_id)!,
            sticky.get(k) ?? null,
          );
          if (value.completedAt)
            await write(
              connection,
              `INSERT INTO document_learning_track_completion(user_id,track_id,completed_at) VALUES(?,?,?) ON DUPLICATE KEY UPDATE completed_at=LEAST(completed_at,VALUES(completed_at))`,
              [start.user_id, start.track_id, value.completedAt],
            );
        }
        // All query tables switch together. Readers use a read transaction to see one generation.
        await write(
          connection,
          'DELETE FROM document_learning_progress_rollup',
        );
        await write(connection, 'DELETE FROM document_learning_user_rollup');
        await write(connection, 'DELETE FROM document_learning_period');
        await write(connection, 'DELETE FROM document_learning_quiz_rollup');
        for (const period of ranges) {
          // term may end before the current cutoff: recompute completion against its own endpoint.
          await this.period(
            connection,
            period,
            learners,
            tracks,
            totals,
            starts,
            completed,
            sticky,
            catalog,
          );
        }
        await connection.commit();
        return 'refreshed' as const;
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    } finally {
      try {
        if (locked)
          await connection.query(
            "SELECT RELEASE_LOCK(CONCAT(DATABASE(), ':learning-rollup'))",
          );
      } finally {
        connection.release();
      }
    }
  }
  private async period(
    db: Sql,
    period: Period,
    learners: Map<string, Extract<Ref, { kind: 'learner' }>>,
    tracks: Map<string, Extract<Ref, { kind: 'track' }>>,
    totals: Map<string, number>,
    starts: Start[],
    completed: Completion[],
    sticky: Map<string, string>,
    catalog: Map<string, Extract<Ref, { kind: 'content' }>>,
  ) {
    const from = sqlTime(period.from),
      to = sqlTime(period.to);
    const users = await rows<User>(
      db,
      `SELECT user_id,COUNT(*) AS events,
      COUNT(DISTINCT CASE WHEN event_name='video_start' THEN content_id END) AS video_views,
      SUM(event_name='quiz_submit') AS quiz_attempts,
      COALESCE(SUM(CASE WHEN event_name='quiz_submit' THEN score END),0) AS score_sum,
      COUNT(CASE WHEN event_name='quiz_submit' THEN score END) AS score_count,
      MAX(event_time) AS last_event_at
      FROM document_learning_log WHERE event_time>=? AND event_time<? GROUP BY user_id`,
      [from, to],
    );
    const times = new Map<string, string[]>();
    for (const c of completed)
      if (c.completed_at < to) {
        const k = key(c.user_id, c.track_id);
        times.set(k, [...(times.get(k) ?? []), c.completed_at]);
      }
    const active = new Set(users.map((u) => u.user_id));
    for (const u of users) {
      const ref = learners.get(u.user_id);
      if (!ref) throw new Error('LEARNING_REFERENCE_INCOMPLETE');
      await write(
        db,
        `INSERT INTO document_learning_user_rollup(period_kind,user_id,name,consent_granted,events,video_views,quiz_attempts,score_sum,score_count,last_event_at) VALUES(?,?,?,?,?,?,?,?,?,?)`,
        [
          period.kind,
          u.user_id,
          ref.name,
          ref.consent.granted,
          u.events,
          u.video_views,
          u.quiz_attempts,
          u.score_sum,
          u.score_count,
          u.last_event_at,
        ],
      );
    }
    for (const start of starts)
      if (active.has(start.user_id) && start.started_at < to) {
        const k = key(start.user_id, start.track_id),
          prior = sticky.get(k);
        const p = progressOf(
          times.get(k) ?? [],
          totals.get(start.track_id) ?? 0,
          prior && prior < to ? prior : null,
        );
        await write(
          db,
          `INSERT INTO document_learning_progress_rollup(period_kind,user_id,track_id,title,progress,completed,in_cohort) VALUES(?,?,?,?,?,?,?)`,
          [
            period.kind,
            start.user_id,
            start.track_id,
            tracks.get(start.track_id)!.title,
            p.progress,
            !!p.completedAt,
            start.started_at >= from,
          ],
        );
      }
    const quizzes = await rows<{
      user_id: string;
      log_id: string;
      content_id: string;
      track_id: string;
      event_time: string;
      score: number | null;
    }>(
      db,
      "SELECT user_id,log_id,content_id,track_id,event_time,score FROM document_learning_log WHERE event_name='quiz_submit' AND event_time>=? AND event_time<?",
      [from, to],
    );
    for (const q of quizzes)
      await write(
        db,
        'INSERT INTO document_learning_quiz_rollup(period_kind,user_id,log_id,title,track_title,submitted_at,score) VALUES(?,?,?,?,?,?,?)',
        [
          period.kind,
          q.user_id,
          q.log_id,
          catalog.get(q.content_id)!.title,
          tracks.get(q.track_id)!.title,
          q.event_time,
          q.score,
        ],
      );
    await write(
      db,
      'INSERT INTO document_learning_period(kind,from_at,to_at,refreshed_at,report_ready) VALUES(?,?,?,UTC_TIMESTAMP(3),TRUE)',
      [period.kind, from, to],
    );
  }
}
