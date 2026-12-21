import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  rows,
  write,
  transaction,
  fail,
  digest,
  type Sql,
} from '@papers/server';
import {
  lmsReferenceSchema,
  improvementSchema,
  improvementsResponseSchema,
  improvementCoursesResponseSchema,
  improvementCourseDetailSchema,
  type CreateImprovement,
  type UpdateImprovement,
  type ImprovementsQuery,
  type IdentityUser,
  type ImprovementCourse,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { DocumentsV2 } from '../v2/documents.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { isoTime } from '../dashboard/period.js';
import { lifecycle } from '../learning/lifecycle.js';
type Row = {
  id: string;
  track_id: string;
  content_id: string | null;
  action: string;
  action_date: string;
  status: string;
  author_user_id: string;
  author_name: string;
  version: number;
  request_hash: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};
type Reference = {
  removed_at?: string | null;
  entity_id: string;
  revision: number;
  payload: unknown;
};
function reference(row: Reference) {
  return lmsReferenceSchema.parse({
    entity_id: row.entity_id,
    revision: row.revision,
    data:
      typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload,
  }).data;
}
export function canChangeImprovement(user: IdentityUser, author: string) {
  return (
    user.is_active &&
    user.department_key === 'service' &&
    (user.role === 'LEAD' || (user.role === 'STAFF' && user.id === author))
  );
}
export function improvementCursor(value: string | undefined, track: string) {
  if (!value) return null;
  try {
    return z
      .strictObject({
        track: z.literal(track),
        date: z.iso.date(),
        id: z.uuid(),
      })
      .parse(JSON.parse(Buffer.from(value, 'base64url').toString()));
  } catch {
    fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
  }
}
const present = (row: Row, user: IdentityUser) =>
  improvementSchema.parse({
    id: row.id,
    track_id: row.track_id,
    content_id: row.content_id,
    action: row.action,
    action_date: row.action_date,
    status: row.status,
    author: { id: row.author_user_id, name: row.author_name },
    version: row.version,
    created_at: isoTime(row.created_at),
    updated_at: isoTime(row.updated_at),
    editable: canChangeImprovement(user, row.author_user_id),
  });
@Injectable()
export class CourseImprovements {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
  ) {}
  private async user(req: Request) {
    const user = await this.identity.session(req);
    requireLearningAccess(user);
    return user;
  }
  private async course(db: Sql, id: string, lock = false) {
    const [row] = await rows<Reference>(
      db,
      "SELECT entity_id,revision,payload,removed_at FROM document_lms_reference WHERE entity_kind='track' AND entity_id=?" +
        (lock ? ' FOR SHARE' : ''),
      [id],
    );
    if (!row)
      fail(404, 'COURSE_NOT_FOUND', '동기화된 강좌를 찾을 수 없습니다.');
    const data = reference(row);
    if (data.kind !== 'track' || data.track_id !== id)
      fail(404, 'COURSE_NOT_FOUND', '강좌를 찾을 수 없습니다.');
    return {
      lifecycle: lifecycle(Boolean(row.removed_at), data.retired_at),
      course: {
        track_id: data.track_id,
        title: data.title,
        category_name: data.category_name,
        difficulty: data.difficulty,
      },
    };
  }
  private async content(db: Sql, track: string, id: string | null) {
    if (!id) return;
    const [row] = await rows<Reference>(
      db,
      "SELECT entity_id,revision,payload,removed_at FROM document_lms_reference WHERE entity_kind='content' AND entity_id=? FOR SHARE",
      [id],
    );
    const d = row ? reference(row) : null;
    if (
      !d ||
      d.kind !== 'content' ||
      d.content_id !== id ||
      d.track_id !== track ||
      !['video', 'quiz'].includes(d.content_type)
    )
      fail(
        400,
        'INVALID_CONTENT',
        '이 강좌에 속한 영상 또는 퀴즈를 선택해 주세요.',
      );
    if (row.removed_at) return true;
    if (!d.section_id) return false;
    const [section] = await rows<{ removed_at: string | null }>(
      db,
      "SELECT removed_at FROM document_lms_reference WHERE entity_kind='section' AND entity_id=? FOR SHARE",
      [d.section_id],
    );
    return Boolean(section?.removed_at);
  }
  async courses(req: Request, q: { after?: string; limit: number }) {
    await this.user(req);
    const found = await rows<Reference>(
      this.documents.db,
      `SELECT entity_id,revision,payload FROM document_lms_reference WHERE entity_kind='track' AND removed_at IS NULL AND JSON_EXTRACT(payload,'$.retired_at') IS NULL${q.after ? ' AND entity_id>?' : ''} ORDER BY entity_id LIMIT ${q.limit + 1}`,
      q.after ? [q.after] : [],
    );
    const page = found.slice(0, q.limit);
    return improvementCoursesResponseSchema.parse({
      items: page.map((r) => {
        const d = reference(r);
        if (d.kind !== 'track') throw new Error('Invalid track reference');
        return {
          track_id: d.track_id,
          title: d.title,
          category_name: d.category_name,
          difficulty: d.difficulty,
        };
      }),
      next_cursor: found.length > q.limit ? page.at(-1)!.entity_id : null,
    });
  }
  async detail(req: Request, track: string) {
    await this.user(req);
    const { course } = await this.course(this.documents.db, track);
    const found = await rows<Reference>(
      this.documents.db,
      "SELECT entity_id,revision,payload FROM document_lms_reference WHERE entity_kind='content' AND JSON_UNQUOTE(JSON_EXTRACT(payload,'$.track_id'))=? ORDER BY entity_id",
      [track],
    );
    const contents: ImprovementCourse['contents'] = [];
    for (const row of found) {
      const d = reference(row);
      if (
        d.kind === 'content' &&
        d.track_id === track &&
        (d.content_type === 'video' || d.content_type === 'quiz')
      )
        contents.push({
          content_id: d.content_id,
          title: d.title,
          content_type: d.content_type,
        });
    }
    return improvementCourseDetailSchema.parse({ ...course, contents });
  }
  async list(req: Request, track: string, q: ImprovementsQuery) {
    const user = await this.user(req);
    await this.course(this.documents.db, track);
    const point = improvementCursor(q.cursor, track);
    const found = await rows<Row>(
      this.documents.db,
      `SELECT * FROM course_improvement WHERE track_id=? AND deleted_at IS NULL${point ? ' AND (action_date<? OR (action_date=? AND id<?))' : ''} ORDER BY action_date DESC,id DESC LIMIT ${q.limit + 1}`,
      [track, ...(point ? [point.date, point.date, point.id] : [])],
    );
    const page = found.slice(0, q.limit),
      last = page.at(-1);
    return improvementsResponseSchema.parse({
      items: page.map((r) => present(r, user)),
      next_cursor:
        found.length > q.limit && last
          ? Buffer.from(
              JSON.stringify({ track, date: last.action_date, id: last.id }),
            ).toString('base64url')
          : null,
    });
  }
  async create(req: Request, track: string, input: CreateImprovement) {
    const user = await this.user(req);
    const hash = digest(
      JSON.stringify({
        track,
        action: input.action,
        action_date: input.action_date,
        status: input.status,
        content_id: input.content_id,
      }),
    );
    return transaction(this.documents.db, async (db) => {
      const course = await this.course(db, track, true);
      const removed = await this.content(db, track, input.content_id);
      const id = randomUUID();
      await write(
        db,
        'INSERT INTO course_improvement(id,track_id,content_id,action,action_date,status,author_user_id,author_name,request_id,request_hash) VALUES(?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE request_id=VALUES(request_id)',
        [
          id,
          track,
          input.content_id,
          input.action,
          input.action_date,
          input.status,
          user.id,
          user.name,
          input.request_id,
          hash,
        ],
      );
      const [saved] = await rows<Row>(
        db,
        'SELECT * FROM course_improvement WHERE author_user_id=? AND request_id=? FOR UPDATE',
        [user.id, input.request_id],
      );
      if (!saved || saved.request_hash !== hash || saved.deleted_at)
        fail(
          409,
          'REQUEST_CONFLICT',
          '이미 처리된 요청입니다. 목록을 확인한 뒤 새 기록으로 작성해 주세요.',
        );
      // Old request IDs still replay after retirement. Roll back only a new insert.
      if (saved.id === id && (removed || course.lifecycle !== 'active'))
        fail(
          409,
          'COURSE_RETIRED',
          '종료되거나 삭제된 강좌 또는 수업에는 새 개선 기록을 작성할 수 없습니다.',
        );
      return present(saved, user);
    });
  }
  async change(
    req: Request,
    track: string,
    id: string,
    version: number,
    input?: UpdateImprovement,
  ) {
    const user = await this.user(req);
    return transaction(this.documents.db, async (db) => {
      await this.course(db, track, true);
      // Lock references before the record consistently with creation.
      if (input) await this.content(db, track, input.content_id);
      const [row] = await rows<Row>(
        db,
        'SELECT * FROM course_improvement WHERE id=? AND track_id=? AND deleted_at IS NULL FOR UPDATE',
        [id, track],
      );
      if (!row)
        fail(404, 'IMPROVEMENT_NOT_FOUND', '개선 기록을 찾을 수 없습니다.');
      if (!canChangeImprovement(user, row.author_user_id))
        fail(
          403,
          'FORBIDDEN',
          '작성자 또는 서비스팀 팀장만 변경할 수 있습니다.',
        );
      if (row.version !== version)
        fail(
          409,
          'VERSION_CONFLICT',
          '다른 사용자가 변경한 기록입니다. 목록을 새로 불러온 뒤 다시 수정해 주세요.',
        );
      if (!input) {
        await write(
          db,
          'UPDATE course_improvement SET deleted_at=UTC_TIMESTAMP(3),updated_at=UTC_TIMESTAMP(3),version=version+1 WHERE id=?',
          [id],
        );
        return;
      }
      await write(
        db,
        'UPDATE course_improvement SET action=?,action_date=?,content_id=?,status=?,version=version+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?',
        [input.action, input.action_date, input.content_id, input.status, id],
      );
      const [saved] = await rows<Row>(
        db,
        'SELECT * FROM course_improvement WHERE id=?',
        [id],
      );
      return present(saved, user);
    });
  }
}
