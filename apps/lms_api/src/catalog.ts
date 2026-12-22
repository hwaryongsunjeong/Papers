import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { database, fail, rows, transaction } from '@papers/server';
import {
  lmsCategoriesSchema,
  lmsTrackDetailSchema,
  lmsTrackSummarySchema,
  type LmsTrackQuery,
} from '@papers/schemas';
import type { Sql } from '@papers/server';

type TrackRow = {
  rating_average: number | null;
  review_count: number;
  track_id: string;
  retired_at: string | null;
  title: string;
  category_id: string;
  category_name: string;
  difficulty: string;
  instructor_name: string | null;
  subtitle: string | null;
  instructor_bio: string | null;
  description: string[];
  goals: string[];
  audience: string[];
  tags: string[];
  thumbnail_theme: string | null;
  badge: string | null;
  grade_label: string | null;
  updated_label: string | null;
  sections_count: number;
  videos_count: number;
  quizzes_count: number;
  questions_count: number;
  video_sec: number;
};
const select = `SELECT t.*, cat.name AS category_name,
 (SELECT ROUND(AVG(r.rating),1) FROM course_review r WHERE r.track_id=t.track_id) AS rating_average,
 (SELECT COUNT(*) FROM course_review r WHERE r.track_id=t.track_id) AS review_count,
 (SELECT COUNT(*) FROM section s WHERE s.track_id=t.track_id) AS sections_count,
 (SELECT COUNT(*) FROM content c WHERE c.track_id=t.track_id AND c.content_type='video') AS videos_count,
 (SELECT COUNT(*) FROM content c WHERE c.track_id=t.track_id AND c.content_type='quiz') AS quizzes_count,
 (SELECT COUNT(*) FROM question q JOIN content c ON c.content_id=q.content_id WHERE c.track_id=t.track_id) AS questions_count,
 (SELECT COALESCE(SUM(c.duration_sec),0) FROM content c WHERE c.track_id=t.track_id AND c.content_type='video') AS video_sec
 FROM track t JOIN category cat ON cat.id=t.category_id`;
function summary(row: TrackRow) {
  return lmsTrackSummarySchema.parse({
    ...row,
    rating_average: row.rating_average,
    review_count: Number(row.review_count),
    counts: {
      sections: Number(row.sections_count),
      videos: Number(row.videos_count),
      quizzes: Number(row.quizzes_count),
      questions: Number(row.questions_count),
      video_sec: Number(row.video_sec),
    },
  });
}
@Injectable()
export class Catalog implements OnModuleDestroy {
  private readonly db = database('lms');
  async onModuleDestroy() {
    await this.db.end();
  }
  async health() {
    await rows(this.db, 'SELECT 1');
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
  async categories() {
    return lmsCategoriesSchema.parse({
      items: await rows(this.db, 'SELECT id,name FROM category ORDER BY id'),
    });
  }
  async list(query: LmsTrackQuery) {
    const conditions: string[] = ['t.retired_at IS NULL'],
      values: string[] = [];
    if (query.category_id) {
      conditions.push('t.category_id=?');
      values.push(query.category_id);
    }
    if (query.difficulty) {
      conditions.push('t.difficulty=?');
      values.push(query.difficulty);
    }
    if (query.q) {
      // LOCATE treats % and _ literally; all values are bound parameters.
      conditions.push(
        `(LOCATE(LOWER(?),LOWER(t.title)) > 0 OR LOCATE(LOWER(?),LOWER(COALESCE(t.instructor_name,''))) > 0 OR EXISTS (SELECT 1 FROM JSON_TABLE(t.tags, '$[*]' COLUMNS(tag VARCHAR(2000) PATH '$')) jt WHERE LOCATE(LOWER(?),LOWER(jt.tag)) > 0))`,
      );
      values.push(query.q, query.q, query.q);
    }
    return {
      items: (
        await rows<TrackRow>(
          this.db,
          select +
            (conditions.length ? ' WHERE ' + conditions.join(' AND ') : '') +
            ' ORDER BY t.track_id',
          values,
        )
      ).map(summary),
    };
  }
  async detail(id: string) {
    return transaction(this.db, (tx) => this.readDetail(tx, id));
  }
  private async readDetail(tx: Sql, id: string) {
    const [track] = await rows<TrackRow>(tx, select + ' WHERE t.track_id=?', [
      id,
    ]);
    if (!track) fail(404, 'TRACK_NOT_FOUND', '강좌를 찾을 수 없습니다.');
    const [root] = await rows<{ content_id: string }>(
      tx,
      "SELECT content_id FROM content WHERE track_id=? AND content_type='track'",
      [id],
    );
    if (!root)
      fail(
        503,
        'CATALOG_UNAVAILABLE',
        '강좌 정보를 준비하고 있습니다. 잠시 후 다시 시도해 주세요.',
      );
    const sections = await rows<{
      section_id: string;
      title: string;
      position: number;
    }>(
      tx,
      'SELECT section_id,title,position FROM section WHERE track_id=? ORDER BY position,section_id',
      [id],
    );
    const contents = await rows<{
      section_id: string;
      content_id: string;
      content_type: string;
      position: number;
      title: string;
      duration_sec: number | null;
      summary: string | null;
      question_count: number;
    }>(
      tx,
      `SELECT c.section_id,c.content_id,c.content_type,c.position,c.title,c.duration_sec,c.summary,
      (SELECT COUNT(*) FROM question q WHERE q.content_id=c.content_id) AS question_count
      FROM content c WHERE c.track_id=? AND c.content_type IN ('video','quiz') ORDER BY c.position,c.content_id`,
      [id],
    );
    return lmsTrackDetailSchema.parse({
      ...summary(track),
      ...(track.retired_at
        ? {
            retired_at: new Date(
              track.retired_at.replace(' ', 'T') + 'Z',
            ).toISOString(),
          }
        : {}),
      track_content_id: root.content_id,
      description: track.description,
      goals: track.goals,
      audience: track.audience,
      instructor_bio: track.instructor_bio,
      sections: sections.map((section) => ({
        ...section,
        contents: contents.filter((c) => c.section_id === section.section_id),
      })),
    });
  }
}
