import { CourseRun, readPages, type Options } from './safeguards.js';
import { randomUUID } from 'node:crypto';
import { database, rows, write, type Sql } from '@papers/server';
import {
  lmsReferenceSchema,
  courseLogSchema,
  learningDetailSchema,
  lmsReviewEventSchema,
} from '@papers/schemas';
import { periods, sqlTime, isoTime } from '../dashboard/period.js';
import {
  computeCourses,
  type IndexedInput,
  type MetricLog,
  type MetricDetail,
} from './compute.js';
type Pool = ReturnType<typeof database>;
const json = (value: unknown) =>
  typeof value === 'string' ? JSON.parse(value) : value;

export async function loadCourses(
  db: Sql,
  run: CourseRun,
  ranges: ReturnType<typeof periods>,
): Promise<IndexedInput> {
  const details = new Map<string, MetricDetail>();
  const removedTracks = new Set<string>();
  const input: IndexedInput = {
    removedTracks,
    references: [],
    logs: [],
    details,
    reviews: [],
    completions: [],
  };
  // Keep repeated catalogue IDs and timestamps shared without growing a cache
  // proportional to the number of distinct event times.
  const strings = new Map<string, string>();
  function shared<T extends string>(value: T): T {
    const found = strings.get(value);
    if (found !== undefined) return found as T;
    if (strings.size < 8192) strings.set(value, value);
    return value;
  }
  const cutoff = sqlTime(ranges[0].to);
  const start = sqlTime(
    ranges.reduce((min, p) => (p.from < min ? p.from : min), ranges[0].from),
  );
  await readPages<{
    entity_kind: string;
    removed_at: string | null;
    entity_id: string;
    revision: number;
    payload: unknown;
  }>(
    db,
    run,
    'references',
    'SELECT entity_kind,entity_id,revision,payload,removed_at FROM document_lms_reference WHERE 1=1',
    ['entity_kind', 'entity_id'],
    (r) => {
      if (r.entity_kind === 'track' && r.removed_at)
        removedTracks.add(r.entity_id);
      input.references.push(
        lmsReferenceSchema.parse({ ...r, data: json(r.payload) }).data,
      );
    },
  );
  await readPages<MetricLog>(
    db,
    run,
    'logs',
    'SELECT log_id,user_id,track_id,content_id,event_name,event_time,progress_status,score,content_type FROM document_learning_log WHERE event_time<?',
    ['log_id'],
    (l) => {
      l.event_time = isoTime(l.event_time);
      const row = courseLogSchema.parse(l);
      row.track_id = shared(row.track_id);
      row.content_id = shared(row.content_id);
      row.user_id = shared(row.user_id);
      row.event_time = shared(row.event_time);
      row.event_name = shared(row.event_name);
      input.logs.push(row);
    },
    [cutoff],
  );
  // Details form an ordered subset of the logs (the same primary key
  // collation and snapshot). Reuse the matching UUID instead of retaining
  // a second driver string. Missing details do not shift subsequent matches.
  let logIndex = 0;
  // Heartbeats at the same position can share immutable playback data.
  // Bound the cache even for fractional positions and long videos.
  const playbackCache = new Map<number, MetricDetail>();
  await readPages<{ log_id: string; playback: unknown; answers: unknown }>(
    db,
    run,
    'details',
    'SELECT d.log_id,d.playback,d.answers FROM document_learning_detail d JOIN document_learning_log l ON l.log_id=d.log_id WHERE l.event_time>=? AND l.event_time<?',
    ['d.log_id'],
    (d) => {
      const detail = learningDetailSchema.parse({
        log_id: d.log_id,
        playback: json(d.playback),
        answers: json(d.answers),
      });
      while (
        logIndex < input.logs.length &&
        input.logs[logIndex].log_id !== detail.log_id
      )
        logIndex++;
      if (logIndex < input.logs.length)
        detail.log_id = input.logs[logIndex++].log_id;
      const playback = detail.playback;
      if (playback) {
        const cached = playbackCache.get(playback.position_sec);
        if (
          cached?.playback &&
          cached.playback.prev_position_sec === playback.prev_position_sec &&
          cached.playback.playback_rate === playback.playback_rate
        ) {
          details.set(detail.log_id, cached);
          return;
        }
        const value = { playback, answers: null };
        if (playbackCache.size < 4096)
          playbackCache.set(playback.position_sec, value);
        details.set(detail.log_id, value);
      } else
        details.set(detail.log_id, { playback: null, answers: detail.answers });
    },
    [start, cutoff],
  );
  await readPages<Record<string, unknown>>(
    db,
    run,
    'reviews',
    'SELECT review_id,user_id,track_id,rating,text,completed_at_review,source_version,source_created_at,source_updated_at,analysis,mentions FROM document_lms_review WHERE 1=1',
    ['review_id'],
    (r) => {
      input.reviews.push(
        lmsReviewEventSchema.parse({
          ...r,
          completed_at_review: !!r.completed_at_review,
          source_created_at: isoTime(r.source_created_at as string),
          source_updated_at: isoTime(r.source_updated_at as string),
          analysis: json(r.analysis),
          mentions: json(r.mentions),
        }),
      );
    },
  );
  await readPages<IndexedInput['completions'][number]>(
    db,
    run,
    'completions',
    'SELECT user_id,track_id,completed_at FROM document_learning_track_completion WHERE 1=1',
    ['user_id', 'track_id'],
    (r) => {
      input.completions.push({ ...r, completed_at: isoTime(r.completed_at) });
    },
  );
  return input;
}
export class CourseAggregator {
  private failures = 0;
  constructor(
    private readonly db: Pool,
    private readonly options: Options = {},
  ) {}
  async run(now = new Date(), termStart?: string, termEnd?: string) {
    const started = performance.now();
    const run = new CourseRun(this.options);
    let status: 'busy' | 'refreshed' | 'failed' = 'failed';
    let failure: unknown;
    try {
      run.check();
      status = await this.refresh(run, now, termStart, termEnd);
      if (status === 'refreshed') this.failures = 0;
      return status;
    } catch (error) {
      failure = error;
      this.failures++;
      throw error;
    } finally {
      const entry = run.report(
        status,
        Math.floor(performance.now() - started),
        this.failures,
        failure,
      );
      if (this.options.emit) this.options.emit(entry);
      else console.log(JSON.stringify(entry));
    }
  }
  private async refresh(
    run: CourseRun,
    now: Date,
    termStart?: string,
    termEnd?: string,
  ): Promise<'busy' | 'refreshed'> {
    const ranges = periods(now, termStart, termEnd),
      generation = randomUUID();
    const db = await this.db.getConnection();
    let locked = false;
    try {
      const [lock] = await rows<{ acquired: number }>(
        db,
        "SELECT GET_LOCK(CONCAT(DATABASE(),':course-analytics'),0) AS acquired",
      );
      if (lock.acquired !== 1) return 'busy';
      locked = true;
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const [existing] = await rows<{ to_at: string }>(
          db,
          "SELECT to_at FROM document_course_analytics_period WHERE kind='d7'",
        );
        if (existing && isoTime(existing.to_at) > ranges[0].to)
          throw Error('STALE_NEWER_SNAPSHOT');
        const input = await loadCourses(db, run, ranges);
        await write(db, 'DELETE FROM document_course_analytics');
        await write(db, 'DELETE FROM document_course_analytics_period');
        for (const period of ranges) {
          run.check();
          const courses = computeCourses(
            input,
            period,
            generation,
            now.toISOString(),
          );
          run.courses = courses.length;
          run.check();
          for (const course of courses)
            await write(
              db,
              'INSERT INTO document_course_analytics(period_kind,track_id,payload) VALUES(?,?,?)',
              [period.kind, course.course.track_id, JSON.stringify(course)],
            );
          await write(
            db,
            'INSERT INTO document_course_analytics_period(kind,generation,from_at,to_at,refreshed_at) VALUES(?,?,?,?,?)',
            [
              period.kind,
              generation,
              sqlTime(period.from),
              sqlTime(period.to),
              sqlTime(now.toISOString()),
            ],
          );
        }
        run.check();
        await db.commit();
        return 'refreshed';
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      try {
        if (locked)
          await db.query(
            "SELECT RELEASE_LOCK(CONCAT(DATABASE(),':course-analytics'))",
          );
      } finally {
        db.release();
      }
    }
  }
}
