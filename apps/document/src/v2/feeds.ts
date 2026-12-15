import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { rows, write, transaction, digest, fail } from '@papers/server';
import {
  documentRecordIdSchema,
  documentHistoryResponseSchema,
  documentCommentsResponseSchema,
  documentNotificationsResponseSchema,
  type IdentityUser,
  type DocumentFeedQuery,
  type NotificationsQuery,
} from '@papers/schemas';
import { DocumentsV2, canRead } from './documents.js';
import { IdentityV2 } from './identity.js';
const time = (value: string) =>
  new Date(
    value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'),
  ).toISOString();
function scope(user: IdentityUser) {
  return user.role === 'ADMIN'
    ? { sql: "d.status='confirmed'", args: [] as string[] }
    : { sql: 'd.dept_key=?', args: [user.department_key!] };
}
function cursorPoint(cursor: string | undefined, fingerprint: string) {
  if (!cursor) return undefined;
  try {
    return z
      .object({
        id: documentRecordIdSchema,
        fingerprint: z.literal(fingerprint),
      })
      .parse(JSON.parse(Buffer.from(cursor, 'base64url').toString())).id;
  } catch {
    fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
  }
}
function page<T extends { id: string }>(
  found: T[],
  limit: number,
  fingerprint: string,
) {
  const items = found.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    next_cursor:
      found.length > limit && last
        ? Buffer.from(JSON.stringify({ id: last.id, fingerprint })).toString(
            'base64url',
          )
        : null,
  };
}
@Injectable()
export class DocumentFeedsV2 {
  constructor(
    private readonly documents: DocumentsV2,
    private readonly identity: IdentityV2,
  ) {}
  private async access(id: string, user: IdentityUser) {
    const [doc] = await rows<{ dept_key: string; status: string }>(
      this.documents.db,
      'SELECT dept_key,status FROM document WHERE id=? AND deleted_at IS NULL',
      [id],
    );
    if (!doc || !canRead(user, doc))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
  }
  async documentFeed(
    req: Request,
    id: string,
    kind: 'history' | 'comments',
    query: DocumentFeedQuery,
  ) {
    const user = await this.identity.session(req);
    await this.access(id, user);
    const fingerprint = digest(JSON.stringify({ user: user.id, id, kind }));
    const point = cursorPoint(query.cursor, fingerprint);
    const visible = scope(user);
    const table = kind === 'history' ? 'document_status_history' : 'comment';
    type FeedRow = {
      id: string;
      prev_status: string | null;
      new_status: string;
      actor_user_id: string;
      actor_name: string;
      rejection_reason: string | null;
      created_at: string;
      author_user_id: string;
      author_name: string;
      author_role_in_doc: string | null;
      text: string;
      parent_comment_id: string | null;
      comment_type: string;
      edited_at: string | null;
      deleted_at: string | null;
    };
    const found = await rows<FeedRow>(
      this.documents.db,
      `SELECT f.*,CAST(f.id AS CHAR) AS id${kind === 'comments' ? ',CAST(f.parent_comment_id AS CHAR) AS parent_comment_id' : ''} FROM ${table} f JOIN document d ON d.id=f.document_id WHERE f.document_id=? AND d.deleted_at IS NULL AND ${visible.sql}${kind === 'comments' ? ' AND (f.deleted_at IS NULL OR EXISTS(SELECT 1 FROM comment reply WHERE reply.parent_comment_id=f.id AND reply.deleted_at IS NULL))' : ''}${point ? ' AND f.id<?' : ''} ORDER BY f.id DESC LIMIT ${query.limit + 1}`,
      [id, ...visible.args, ...(point ? [point] : [])],
    );
    const result = page(found, query.limit, fingerprint);
    if (kind === 'history')
      return documentHistoryResponseSchema.parse({
        ...result,
        items: result.items.map((row) => ({
          from_status: row.prev_status,
          to_status: row.new_status,
          actor: { id: row.actor_user_id, name: row.actor_name },
          reason: row.rejection_reason,
          created_at: time(row.created_at),
        })),
      });
    return documentCommentsResponseSchema.parse({
      ...result,
      items: result.items.map((row) => ({
        id: row.id,
        document_id: id,
        author: { id: row.author_user_id, name: row.author_name },
        author_role: row.author_role_in_doc,
        text: row.deleted_at ? '삭제된 댓글입니다.' : row.text,
        deleted: !!row.deleted_at,
        parent_id: row.parent_comment_id,
        comment_type: row.comment_type,
        edited_at: row.edited_at ? time(row.edited_at) : null,
        created_at: time(row.created_at),
      })),
    });
  }
  async notifications(req: Request, query: NotificationsQuery) {
    const user = await this.identity.session(req);
    const visible = scope(user);
    const fingerprint = digest(
      JSON.stringify({
        user: user.id,
        kind: 'notifications',
        unread: !!query.unread,
      }),
    );
    const point = cursorPoint(query.cursor, fingerprint);
    const where = `n.recipient_user_id=? AND d.deleted_at IS NULL AND ${visible.sql}`;
    // Both pages and counts apply current document visibility, not just recipient ownership.
    return transaction(this.documents.db, async (db) => {
      const found = await rows<{
        id: string;
        type: string;
        document_id: string;
        document_title: string;
        read_at: string | null;
        created_at: string;
      }>(
        db,
        `SELECT n.*,CAST(n.id AS CHAR) AS id FROM notification n JOIN document d ON d.id=n.document_id WHERE ${where}${query.unread ? ' AND n.read_at IS NULL' : ''}${point ? ' AND n.id<?' : ''} ORDER BY n.id DESC LIMIT ${query.limit + 1}`,
        [user.id, ...visible.args, ...(point ? [point] : [])],
      );
      const [count] = await rows<{ total: number }>(
        db,
        `SELECT COUNT(*) AS total FROM notification n JOIN document d ON d.id=n.document_id WHERE ${where} AND n.read_at IS NULL`,
        [user.id, ...visible.args],
      );
      const result = page(found, query.limit, fingerprint);
      return documentNotificationsResponseSchema.parse({
        ...result,
        unread_count: count.total,
        items: result.items.map((row) => ({
          id: row.id,
          type: row.type,
          document: { id: row.document_id, title: row.document_title },
          read: !!row.read_at,
          created_at: time(row.created_at),
        })),
      });
    });
  }
  async markRead(req: Request, id?: string) {
    const user = await this.identity.session(req);
    const visible = scope(user);
    const where = `n.recipient_user_id=? AND d.deleted_at IS NULL AND ${visible.sql}`;
    await transaction(this.documents.db, async (db) => {
      if (id) {
        const found = await rows(
          db,
          `SELECT n.id FROM notification n JOIN document d ON d.id=n.document_id WHERE ${where} AND n.id=? FOR UPDATE`,
          [user.id, ...visible.args, id],
        );
        if (!found.length)
          fail(404, 'NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다.');
      }
      await write(
        db,
        `UPDATE notification n JOIN document d ON d.id=n.document_id SET n.read_at=UTC_TIMESTAMP(3) WHERE ${where} AND n.read_at IS NULL${id ? ' AND n.id=?' : ''}`,
        [user.id, ...visible.args, ...(id ? [id] : [])],
      );
    });
  }
}
