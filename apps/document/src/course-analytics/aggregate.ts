import { randomUUID } from 'node:crypto';
import { database, rows, write, type Sql } from '@papers/server';
import {
  lmsReferenceSchema,
  lmsEventEnvelopeSchema,
  lmsReviewEventSchema,
} from '@papers/schemas';
import { periods, sqlTime, isoTime } from '../dashboard/period.js';
import {
  computeCourses,
  type AnalyticsInput,
  type Log,
  type Detail,
} from './compute.js';
type Pool = ReturnType<typeof database>;
const json = (value: unknown) =>
  typeof value === 'string' ? JSON.parse(value) : value;
// DEFAULT: fail closed above this per-source limit; retain the last complete generation.
const limit = 200000;
async function bounded<T extends object>(
  db: Sql,
  sql: string,
  args: string[] = [],
): Promise<T[]> {
  const result = await rows<T>(db, sql + ' LIMIT ' + (limit + 1), args);
  if (result.length > limit) throw Error('COURSE_SOURCE_LIMIT');
  return result;
}
export class CourseAggregator {
  constructor(private readonly db: Pool) {}
  async run(now = new Date(), termStart?: string, termEnd?: string) {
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
          throw Error('Cannot replace newer snapshot');
        const referenceRows = await bounded<{
          entity_id: string;
          revision: number;
          payload: unknown;
        }>(db, 'SELECT entity_id,revision,payload FROM document_lms_reference');
        const logRows = await bounded<Log>(
          db,
          'SELECT * FROM document_learning_log WHERE event_time<?',
          [sqlTime(ranges[0].to)],
        );
        const envelope = {
          event_id: randomUUID(),
          producer: 'lms_api',
          version: 1,
          occurred_at: now.toISOString(),
        };
        const logs = logRows.map(
          (l) =>
            lmsEventEnvelopeSchema.parse({
              ...envelope,
              type: 'lms.learning_log.recorded',
              payload: {
                ...l,
                event_time: isoTime(l.event_time),
                received_at: isoTime(l.received_at),
              },
            }).payload as Log,
        );
        const detailRows = await bounded<{
          log_id: string;
          playback: unknown;
          answers: unknown;
        }>(
          db,
          'SELECT d.log_id,d.playback,d.answers FROM document_learning_detail d JOIN document_learning_log l ON l.log_id=d.log_id WHERE l.event_time>=? AND l.event_time<?',
          [
            sqlTime(
              ranges.reduce(
                (min, p) => (p.from < min ? p.from : min),
                ranges[0].from,
              ),
            ),
            sqlTime(ranges[0].to),
          ],
        );
        const details = detailRows.map(
          (d) =>
            lmsEventEnvelopeSchema.parse({
              ...envelope,
              type: 'lms.learning_detail.recorded',
              payload: {
                ...d,
                playback: json(d.playback),
                answers: json(d.answers),
              },
            }).payload as Detail,
        );
        const reviewRows = await bounded<Record<string, unknown>>(
          db,
          'SELECT * FROM document_lms_review',
        );
        const completionRows = await bounded<{
          user_id: string;
          track_id: string;
          completed_at: string;
        }>(
          db,
          'SELECT user_id,track_id,completed_at FROM document_learning_track_completion',
        );
        const input: AnalyticsInput = {
          references: referenceRows.map(
            (r) =>
              lmsReferenceSchema.parse({ ...r, data: json(r.payload) }).data,
          ),
          logs,
          details,
          reviews: reviewRows.map((r) =>
            lmsReviewEventSchema.parse({
              ...r,
              completed_at_review: !!r.completed_at_review,
              source_created_at: isoTime(r.source_created_at as string),
              source_updated_at: isoTime(r.source_updated_at as string),
              analysis: json(r.analysis),
              mentions: json(r.mentions),
            }),
          ),
          completions: completionRows.map((r) => ({
            ...r,
            completed_at: isoTime(r.completed_at),
          })),
        };
        await write(db, 'DELETE FROM document_course_analytics');
        await write(db, 'DELETE FROM document_course_analytics_period');
        for (const period of ranges) {
          const courses = computeCourses(
            input,
            period,
            generation,
            now.toISOString(),
          );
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
