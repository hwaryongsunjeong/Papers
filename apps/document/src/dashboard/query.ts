import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { database, rows, fail, digest, type Sql } from '@papers/server';
import {
  learningDashboardResponseSchema,
  learningLogsResponseSchema,
  type LearningDashboardQuery,
  type LearningLogsQuery,
  type LearningLogRecord,
  type IdentityUser,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { sqlTime, isoTime } from './period.js';

export function requireLearningAccess(
  user: Pick<IdentityUser, 'role' | 'department_key' | 'is_active'>,
) {
  if (
    !user.is_active ||
    !['STAFF', 'LEAD'].includes(user.role) ||
    user.department_key !== 'service'
  )
    fail(
      403,
      'FORBIDDEN',
      '학습 로그는 서비스팀 직원·팀장만 조회할 수 있습니다.',
    );
}
@Injectable()
export class LearningQueries implements OnModuleDestroy {
  private readonly db = database('document');
  constructor(private readonly identity: IdentityV2) {}
  async onModuleDestroy() {
    await this.db.end();
  }
  private async snapshot<T>(read: (db: Sql) => Promise<T>) {
    const connection = await this.db.getConnection();
    try {
      await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await connection.beginTransaction();
      try {
        const result = await read(connection);
        await connection.commit();
        return result;
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    } finally {
      connection.release();
    }
  }
  async dashboard(req: Request, query: LearningDashboardQuery) {
    requireLearningAccess(await this.identity.session(req));
    return this.snapshot(async (db) => {
      const [period] = await rows<{
        from_at: string;
        to_at: string;
        refreshed_at: string;
      }>(
        db,
        'SELECT from_at,to_at,refreshed_at FROM document_learning_period WHERE kind=?',
        [query.period],
      );
      if (!period)
        fail(
          query.period === 'term' ? 400 : 503,
          query.period === 'term'
            ? 'TERM_NOT_AVAILABLE'
            : 'LEARNING_AGGREGATE_NOT_READY',
          query.period === 'term'
            ? '학기 집계가 설정되거나 생성되지 않았습니다.'
            : '학습 집계를 준비하고 있습니다.',
        );
      const args = [query.period, ...(query.user_id ? [query.user_id] : [])];
      const where = 'period_kind=?' + (query.user_id ? ' AND user_id=?' : '');
      type User = {
        user_id: string;
        name: string;
        consent_granted: number;
        events: number;
        video_views: number;
        quiz_attempts: number;
        score_sum: number;
        score_count: number;
        last_event_at: string;
      };
      const users = await rows<User>(
        db,
        `SELECT user_id,name,consent_granted,events,video_views,quiz_attempts,score_sum,score_count,last_event_at FROM document_learning_user_rollup WHERE ${where} ORDER BY user_id`,
        args,
      );
      const progress = await rows<{
        user_id: string;
        track_id: string;
        title: string;
        progress: number;
        completed: number;
        in_cohort: number;
      }>(
        db,
        `SELECT user_id,track_id,title,progress,completed,in_cohort FROM document_learning_progress_rollup WHERE ${where} ORDER BY user_id,track_id`,
        args,
      );
      const byUser = new Map<string, typeof progress>();
      const tracks = new Map<
        string,
        {
          track_id: string;
          title: string;
          learners: number;
          completed: number;
          sum: number;
        }
      >();
      for (const p of progress) {
        const list = byUser.get(p.user_id) ?? [];
        list.push(p);
        byUser.set(p.user_id, list);
        if (!p.in_cohort) continue;
        const t = tracks.get(p.track_id) ?? {
          track_id: p.track_id,
          title: p.title,
          learners: 0,
          completed: 0,
          sum: 0,
        };
        t.learners++;
        t.completed += Number(!!p.completed);
        t.sum += p.progress;
        tracks.set(p.track_id, t);
      }
      const total = (field: 'events' | 'video_views' | 'quiz_attempts') =>
        users.reduce((n, u) => n + u[field], 0);
      const last = users
        .map((u) => u.last_event_at)
        .sort()
        .at(-1);
      return learningDashboardResponseSchema.parse({
        period: {
          kind: query.period,
          from: isoTime(period.from_at),
          to: isoTime(period.to_at),
        },
        refreshed_at: isoTime(period.refreshed_at),
        totals: {
          logs: total('events'),
          learners: users.length,
          video_views: total('video_views'),
          quiz_attempts: total('quiz_attempts'),
        },
        learners: users.map((u) => ({
          user_id: u.user_id,
          name: u.name,
          consent_granted: !!u.consent_granted,
          events: u.events,
          video_views: u.video_views,
          quiz_attempts: u.quiz_attempts,
          average_score: u.score_count
            ? Math.round((u.score_sum / u.score_count) * 100) / 100
            : null,
          progress: (byUser.get(u.user_id) ?? []).map((p) => ({
            track_id: p.track_id,
            title: p.title,
            progress: p.progress,
            completed: !!p.completed,
          })),
        })),
        tracks: [...tracks.values()]
          .sort((a, b) => a.track_id.localeCompare(b.track_id))
          .map((t) => ({
            track_id: t.track_id,
            title: t.title,
            learners: t.learners,
            completed: t.completed,
            average_progress: Math.round((t.sum / t.learners) * 100) / 100,
          })),
        last_event_at: last ? isoTime(last) : null,
      });
    });
  }
  async logs(req: Request, query: LearningLogsQuery) {
    const user = await this.identity.session(req);
    requireLearningAccess(user);
    const scope = digest(
      JSON.stringify({
        user: user.id,
        from: query.from,
        to: query.to,
        user_id: query.user_id,
        track_id: query.track_id,
        event_name: query.event_name,
      }),
    );
    let cursor: { time: string; id: string; scope: string } | undefined;
    if (query.cursor)
      try {
        cursor = z
          .strictObject({
            time: z.iso.datetime(),
            id: z.uuid(),
            scope: z.literal(scope),
          })
          .parse(
            JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')),
          );
      } catch {
        fail(400, 'INVALID_CURSOR', '조회 조건에 맞는 목록 위치가 아닙니다.');
      }
    const where = ['event_time>=?', 'event_time<?'];
    const args: (string | number)[] = [sqlTime(query.from), sqlTime(query.to)];
    for (const column of ['user_id', 'track_id', 'event_name'] as const)
      if (query[column]) {
        where.push(`${column}=?`);
        args.push(query[column]!);
      }
    if (cursor) {
      where.push('(event_time<? OR (event_time=? AND log_id<?))');
      args.push(sqlTime(cursor.time), sqlTime(cursor.time), cursor.id);
    }
    args.push(query.limit + 1);
    const found = await rows<LearningLogRecord>(
      this.db,
      `SELECT log_id,event_time,user_id,content_id,event_name,progress_status,score,schema_version,batch_id,device_os,content_type,track_id FROM document_learning_log WHERE ${where.join(' AND ')} ORDER BY event_time DESC,log_id DESC LIMIT ?`,
      args,
    );
    const items = found
      .slice(0, query.limit)
      .map((r) => ({ ...r, event_time: isoTime(r.event_time) }));
    const last = items.at(-1);
    return learningLogsResponseSchema.parse({
      items,
      next_cursor:
        found.length > query.limit && last
          ? Buffer.from(
              JSON.stringify({ time: last.event_time, id: last.log_id, scope }),
            ).toString('base64url')
          : null,
    });
  }
}
