import {
  Injectable,
  type OnModuleDestroy,
  Controller,
  Get,
  Req,
  Query,
  Param,
} from '@nestjs/common';
import type { Request } from 'express';
import { database, rows, fail, parse } from '@papers/server';
import {
  courseAnalyticsSchema,
  isCourseAnalyticsStale,
  courseAnalyticsListSchema,
  courseAnalyticsQuerySchema,
  lmsIdSchema,
  type CourseAnalyticsQuery,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { isoTime } from '../dashboard/period.js';
@Injectable()
export class CourseQueries implements OnModuleDestroy {
  private readonly db = database('document');
  constructor(private readonly identity: IdentityV2) {}
  async onModuleDestroy() {
    await this.db.end();
  }
  async read(req: Request, query: CourseAnalyticsQuery, track?: string) {
    requireLearningAccess(await this.identity.session(req));
    const db = await this.db.getConnection();
    try {
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const [period] = await rows<{
          generation: string;
          from_at: string;
          to_at: string;
          refreshed_at: string;
          db_now: string;
        }>(
          db,
          'SELECT *,UTC_TIMESTAMP(3) AS db_now FROM document_course_analytics_period WHERE kind=?',
          [query.period],
        );
        if (!period)
          fail(
            query.period === 'term' ? 400 : 503,
            query.period === 'term'
              ? 'TERM_NOT_AVAILABLE'
              : 'COURSE_AGGREGATE_NOT_READY',
            '강좌 분석 집계가 준비되지 않았습니다.',
          );
        const results = await rows<{ payload: unknown }>(
          db,
          'SELECT payload FROM document_course_analytics WHERE period_kind=?' +
            (track ? ' AND track_id=?' : '') +
            ' ORDER BY track_id',
          [query.period, ...(track ? [track] : [])],
        );
        const courses = results.map((r) =>
          courseAnalyticsSchema.parse(
            typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload,
          ),
        );
        for (const c of courses) c.course.lifecycle ??= 'active';
        if (courses.some((c) => c.generation !== period.generation))
          throw Error('Course generation mismatch');
        if (track && !courses.length)
          fail(404, 'NOT_FOUND', '집계된 강좌를 찾을 수 없습니다.');
        const stale = isCourseAnalyticsStale(
          isoTime(period.refreshed_at),
          Date.parse(isoTime(period.db_now)),
        );
        const output = track
          ? { ...courses[0], stale }
          : courseAnalyticsListSchema.parse({
              definition_version: 1,
              stale,
              generation: period.generation,
              period: {
                kind: query.period,
                from: isoTime(period.from_at),
                to: isoTime(period.to_at),
              },
              refreshed_at: isoTime(period.refreshed_at),
              items: courses.map((c) => ({
                ...c.course,
                review_analysis: c.reviews.analysis,
                rating_sum: c.reviews.rating_distribution.reduce(
                  (sum, r) => sum + r.rating * r.count,
                  0,
                ),
              })),
            });
        await db.commit();
        return output;
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      db.release();
    }
  }
}
@Controller('v2/dashboards/courses')
export class CourseAnalyticsController {
  constructor(private readonly service: CourseQueries) {}
  @Get() list(@Req() req: Request, @Query() query: unknown) {
    return this.service.read(req, parse(courseAnalyticsQuerySchema, query));
  }
  @Get(':track') detail(
    @Req() req: Request,
    @Query() query: unknown,
    @Param('track') track: string,
  ) {
    return this.service.read(
      req,
      parse(courseAnalyticsQuerySchema, query),
      parse(lmsIdSchema, track),
    );
  }
}
