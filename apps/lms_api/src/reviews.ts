import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  database,
  rows,
  write,
  transaction,
  fail,
  digest,
  type Sql,
} from '@papers/server';
import {
  lmsReviewSchema,
  lmsReviewEventSchema,
  lmsReviewSortSchema,
  lmsReviewRatingSchema,
  lmsIdSchema,
  type LmsReviewQuery,
  type LmsReviewWrite,
} from '@papers/schemas';
import { utc } from './learners.js';
export const pending = {
  status: 'pending',
  sentiment: null,
  sentiment_score: null,
  model_name: null,
  model_version: null,
  analyzed_at: null,
};
export type ReviewRow = {
  analysis_revisions: number;
  text_version: number;
  review_id: string;
  user_id: string;
  track_id: string;
  learner_name: string;
  rating: number;
  text: string;
  completed_at_review: number;
  version: number;
  created_at: string;
  updated_at: string;
  analysis: unknown;
  mentions: unknown;
};
const select = `SELECT r.*,l.name AS learner_name FROM course_review r JOIN learner l ON l.user_id=r.user_id`;
function publicReview(r: ReviewRow) {
  return lmsReviewSchema.parse({
    ...r,
    version: r.version - r.analysis_revisions,
    completed_at_review: Boolean(r.completed_at_review),
    created_at: utc(r.created_at),
    updated_at: utc(r.updated_at),
  });
}
const json = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
const cursorSchema = z.strictObject({
  track: lmsIdSchema,
  sort: lmsReviewSortSchema,
  id: z.uuid(),
  at: z.iso.datetime(),
  rating: lmsReviewRatingSchema,
});
@Injectable()
export class Reviews implements OnModuleDestroy {
  private readonly db = database('lms');
  async onModuleDestroy() {
    await this.db.end();
  }
  private async exists(db: Sql, track: string, user?: string) {
    if (
      !(await rows(db, 'SELECT track_id FROM track WHERE track_id=?', [track]))
        .length
    )
      fail(404, 'TRACK_NOT_FOUND', '강좌를 찾을 수 없습니다.');
    if (
      user &&
      !(await rows(db, 'SELECT user_id FROM learner WHERE user_id=?', [user]))
        .length
    )
      fail(404, 'LEARNER_NOT_FOUND', '학습자를 찾을 수 없습니다.');
  }
  async own(user: string, track: string) {
    return transaction(this.db, async (db) => {
      await this.exists(db, track, user);
      const [review] = await rows<ReviewRow>(
        db,
        select + ' WHERE r.user_id=? AND r.track_id=?',
        [user, track],
      );
      return {
        review: review ? publicReview(review) : null,
        can_review:
          (
            await rows(
              db,
              'SELECT id FROM enrollment WHERE user_id=? AND track_id=?',
              [user, track],
            )
          ).length > 0,
      };
    });
  }
  async list(track: string, query: LmsReviewQuery) {
    return transaction(this.db, async (db) => {
      await this.exists(db, track);
      const args: (string | number)[] = [track];
      let after = '';
      if (query.cursor) {
        let cursor: z.infer<typeof cursorSchema>;
        try {
          cursor = cursorSchema.parse(
            JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8')),
          );
          if (cursor.track !== track || cursor.sort !== query.sort)
            throw new Error();
        } catch {
          fail(400, 'INVALID_CURSOR', '목록 조건에 맞는 커서를 사용해 주세요.');
        }
        const at = new Date(cursor.at)
          .toISOString()
          .slice(0, 23)
          .replace('T', ' ');
        const timeClause =
          '(r.created_at<? OR (r.created_at=? AND r.review_id<?))';
        if (query.sort === 'created_at:desc') {
          after = ' AND ' + timeClause;
          args.push(at, at, cursor.id);
        } else {
          after = ` AND (r.rating${query.sort === 'rating:asc' ? '>' : '<'}? OR (r.rating=? AND ${timeClause}))`;
          args.push(cursor.rating, cursor.rating, at, at, cursor.id);
        }
      }
      const order =
        query.sort === 'created_at:desc'
          ? ''
          : `r.rating ${query.sort === 'rating:asc' ? 'ASC' : 'DESC'},`;
      const records = await rows<ReviewRow>(
        db,
        select +
          ` WHERE r.track_id=?${after} ORDER BY ${order}r.created_at DESC,r.review_id DESC LIMIT ${query.limit + 1}`,
        args,
      );
      const items = records.slice(0, query.limit).map(publicReview),
        last = items.at(-1);
      return {
        items,
        next_cursor:
          records.length > query.limit && last
            ? Buffer.from(
                JSON.stringify({
                  track,
                  sort: query.sort,
                  id: last.review_id,
                  at: last.created_at,
                  rating: last.rating,
                }),
              ).toString('base64url')
            : null,
      };
    });
  }
  async save(user: string, track: string, input: LmsReviewWrite) {
    return transaction(this.db, async (db) => {
      await this.exists(db, track, user);
      const [learner] = await rows<{ name: string }>(
        db,
        'SELECT name FROM learner WHERE user_id=?',
        [user],
      );
      // Same lock as learning writes: completion and the first-review snapshot are serialized.
      await write(
        db,
        'INSERT INTO learning_lock(user_id) VALUES(?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)',
        [user],
      );
      const [enrollment] = await rows<{ completed_at: string | null }>(
        db,
        'SELECT completed_at FROM enrollment WHERE user_id=? AND track_id=? FOR UPDATE',
        [user, track],
      );
      if (!enrollment)
        fail(
          409,
          'NOT_ENROLLED',
          '강좌 학습을 시작한 뒤 수강평을 작성해 주세요.',
        );
      const [old] = await rows<ReviewRow>(
        db,
        'SELECT * FROM course_review WHERE user_id=? AND track_id=? FOR UPDATE',
        [user, track],
      );
      const hash = digest(JSON.stringify({ user, track, ...input }));
      const [request] = await rows<{ request_hash: string }>(
        db,
        'SELECT request_hash FROM review_request WHERE request_id=? FOR UPDATE',
        [input.request_id],
      );
      if (request) {
        if (request.request_hash !== hash)
          fail(409, 'IDEMPOTENCY_CONFLICT', '같은 요청 ID의 내용이 다릅니다.');
        return {
          review: publicReview({ ...old, learner_name: learner.name }),
          created: false,
        };
      }
      if (
        (old ? old.version - old.analysis_revisions : 0) !==
        input.expected_version
      )
        fail(
          409,
          'VERSION_CONFLICT',
          '수강평이 변경되었습니다. 최신 수강평을 불러온 뒤 다시 저장해 주세요.',
        );
      const id = old?.review_id ?? randomUUID();
      const changed =
        !old || old.rating !== input.rating || old.text !== input.text;
      if (!old)
        await write(
          db,
          'INSERT INTO course_review(review_id,user_id,track_id,rating,text,completed_at_review,version,text_version,analysis,mentions) VALUES(?,?,?,?,?,?,1,1,?,?)',
          [
            id,
            user,
            track,
            input.rating,
            input.text,
            enrollment.completed_at !== null,
            JSON.stringify(pending),
            '[]',
          ],
        );
      else if (changed) {
        const bodyChanged = old.text !== input.text;
        await write(
          db,
          `UPDATE course_review SET rating=?,text=?,version=version+1,text_version=text_version+?,
           analysis_attempts=IF(?,0,analysis_attempts),analysis_due_at=IF(?,UTC_TIMESTAMP(3),analysis_due_at),analysis=?,mentions=?,updated_at=UTC_TIMESTAMP(3) WHERE review_id=?`,
          [
            input.rating,
            input.text,
            bodyChanged ? 1 : 0,
            bodyChanged,
            bodyChanged,
            JSON.stringify(bodyChanged ? pending : json(old.analysis)),
            JSON.stringify(bodyChanged ? [] : json(old.mentions)),
            id,
          ],
        );
      }
      await write(
        db,
        'INSERT INTO review_request(request_id,user_id,track_id,request_hash,review_id) VALUES(?,?,?,?,?)',
        [input.request_id, user, track, hash, id],
      );
      const [saved] = await rows<ReviewRow>(
        db,
        select + ' WHERE r.review_id=?',
        [id],
      );
      if (changed) await enqueueReview(db, saved);
      return {
        review: publicReview({
          ...saved,
          ...(!changed ? old : {}),
          learner_name: learner.name,
        }),
        created: !old,
      };
    }).catch((error: unknown) => {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'ER_DUP_ENTRY'
      )
        fail(409, 'IDEMPOTENCY_CONFLICT', '같은 요청 ID의 내용이 다릅니다.');
      throw error;
    });
  }
}

export async function enqueueReview(db: Sql, saved: ReviewRow) {
  const payload = lmsReviewEventSchema.parse({
    review_id: saved.review_id,
    user_id: saved.user_id,
    track_id: saved.track_id,
    rating: saved.rating,
    text: saved.text,
    completed_at_review: Boolean(saved.completed_at_review),
    source_created_at: utc(saved.created_at),
    source_updated_at: utc(saved.updated_at),
    source_version: saved.version,
    analysis: json(saved.analysis),
    mentions: json(saved.mentions),
  });
  await write(
    db,
    `INSERT INTO lms_outbox(event_id,log_id,event_type,payload) VALUES(?,NULL,'lms.review.changed',?)`,
    [randomUUID(), JSON.stringify(payload)],
  );
}
