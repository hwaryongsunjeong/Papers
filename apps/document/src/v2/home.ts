import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { rows, fail, digest } from '@papers/server';
import {
  activitiesResponseSchema,
  reportSummaryResponseSchema,
  documentKindSchema,
  type ActivitiesQuery,
} from '@papers/schemas';
import { DocumentsV2 } from './documents.js';
import { IdentityV2 } from './identity.js';
import { isoTime, sqlTime } from '../dashboard/period.js';
export function weekBounds(now = new Date()) {
  const d = new Date(now.getTime() + 9 * 3600000);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return {
    from: new Date(d.getTime() - 9 * 3600000).toISOString(),
    to: new Date(d.getTime() + 7 * 86400000 - 9 * 3600000).toISOString(),
  };
}
export const activityExcerpt = (value: string | null) =>
  value === null ? null : value.slice(0, 200).replace(/[\uD800-\uDBFF]$/, '');
@Injectable()
export class DocumentHome {
  constructor(
    private readonly documents: DocumentsV2,
    private readonly identity: IdentityV2,
  ) {}
  async activities(req: Request, q: ActivitiesQuery) {
    const user = await this.identity.session(req);
    if (
      !user.is_active ||
      user.role === 'ADMIN' ||
      user.department_key !== q.department_key
    )
      fail(403, 'FORBIDDEN', '자기 부서의 활동만 조회할 수 있습니다.');
    const scope = digest(JSON.stringify([user.id, q.department_key]));
    let cursor:
      { at: string; type: number; id: string; scope: string } | undefined;
    if (q.cursor)
      try {
        cursor = z
          .strictObject({
            at: z.iso.datetime(),
            type: z.union([z.literal(1), z.literal(2)]),
            id: z.string().regex(/^[1-9][0-9]{0,19}$/),
            scope: z.literal(scope),
          })
          .parse(JSON.parse(Buffer.from(q.cursor, 'base64url').toString()));
      } catch {
        fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
      }
    type Activity = {
      row_id: string;
      sort_type: number;
      document_id: string;
      title: string;
      actor_id: string;
      actor_name: string;
      to_status: string | null;
      comment_excerpt: string | null;
      created_at: string;
    };
    const found = await rows<Activity>(
      this.documents.db,
      `SELECT CAST(a.row_id AS CHAR) AS row_id,a.sort_type,a.document_id,a.title,a.actor_id,a.actor_name,a.to_status,a.comment_excerpt,a.created_at FROM (
   SELECT h.id AS row_id,1 AS sort_type,d.id AS document_id,d.title,h.actor_user_id AS actor_id,h.actor_name,h.new_status AS to_status,NULL AS comment_excerpt,h.created_at FROM document_status_history h JOIN document d ON d.id=h.document_id WHERE d.dept_key=? AND d.deleted_at IS NULL
   UNION ALL
   SELECT c.id,2,d.id,d.title,c.author_user_id,c.author_name,NULL,LEFT(c.text,200),c.created_at FROM comment c JOIN document d ON d.id=c.document_id WHERE d.dept_key=? AND d.deleted_at IS NULL AND c.deleted_at IS NULL
  ) a ${cursor ? 'WHERE a.created_at<? OR (a.created_at=? AND (a.sort_type<? OR (a.sort_type=? AND a.row_id<?)))' : ''} ORDER BY a.created_at DESC,a.sort_type DESC,a.row_id DESC LIMIT ?`,
      [
        q.department_key,
        q.department_key,
        ...(cursor
          ? [
              sqlTime(cursor.at),
              sqlTime(cursor.at),
              cursor.type,
              cursor.type,
              cursor.id,
            ]
          : []),
        q.limit + 1,
      ],
    );
    const page = found.slice(0, q.limit),
      last = page.at(-1);
    return activitiesResponseSchema.parse({
      items: page.map((a) => ({
        type: a.sort_type === 1 ? 'status_changed' : 'comment',
        document: { id: a.document_id, title: a.title },
        actor: { id: a.actor_id, name: a.actor_name },
        to_status: a.to_status,
        comment_excerpt: activityExcerpt(a.comment_excerpt),
        created_at: isoTime(a.created_at),
      })),
      next_cursor:
        found.length > q.limit && last
          ? Buffer.from(
              JSON.stringify({
                at: isoTime(last.created_at),
                type: last.sort_type,
                id: last.row_id,
                scope,
              }),
            ).toString('base64url')
          : null,
    });
  }
  async summary(req: Request) {
    const user = await this.identity.session(req);
    if (!user.is_active || user.role !== 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자만 조회할 수 있습니다.');
    const db = await this.documents.db.getConnection();
    try {
      await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await db.beginTransaction();
      try {
        const filter = "status='confirmed' AND deleted_at IS NULL";
        const counts = await rows<{ kind: string; n: number }>(
          db,
          `SELECT kind,COUNT(*) AS n FROM document WHERE ${filter} GROUP BY kind`,
        );
        const week = weekBounds();
        const [n] = await rows<{ n: number }>(
          db,
          `SELECT COUNT(*) AS n FROM document WHERE ${filter} AND confirmed_at>=? AND confirmed_at<?`,
          [sqlTime(week.from), sqlTime(week.to)],
        );
        const [latest] = await rows<Parameters<DocumentsV2['summary']>[0]>(
          db,
          `SELECT d.*,CAST(d.template_id AS CHAR) AS template_id,EXISTS(SELECT 1 FROM document_star s WHERE s.document_id=d.id AND s.user_id=?) AS starred FROM document d WHERE ${filter} ORDER BY confirmed_at DESC,id DESC LIMIT 1`,
          [user.id],
        );
        const [lab] = await rows<{
          id: string;
          title: string;
          report_data: unknown;
        }>(
          db,
          `SELECT id,title,report_data FROM document WHERE ${filter} AND kind='lab_report' ORDER BY confirmed_at DESC,id DESC LIMIT 1`,
        );
        const result = reportSummaryResponseSchema.parse({
          by_kind: documentKindSchema.options.map((kind) => ({
            kind,
            count: counts.find((c) => c.kind === kind)?.n ?? 0,
          })),
          this_week: n.n,
          latest: latest ? this.documents.summary(latest, user) : null,
          latest_lab_report: lab
            ? {
                ...lab,
                report_data:
                  typeof lab.report_data === 'string'
                    ? JSON.parse(lab.report_data)
                    : lab.report_data,
              }
            : null,
        });
        await db.commit();
        return result;
      } catch (error) {
        await db.rollback();
        throw error;
      }
    } finally {
      db.release();
    }
  }
}
