import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { rows, write, transaction, fail, type Sql } from '@papers/server';
import {
  documentCommentSchema,
  type IdentityUser,
  type CreateDocumentCommentRequest,
} from '@papers/schemas';
import { DocumentsV2, canRead } from './documents.js';
import { IdentityV2 } from './identity.js';
type DocumentRow = {
  id: string;
  dept_key: string;
  status: string;
  title: string;
  author_user_id: string;
  reviewer_user_id: string | null;
};
type CommentRow = {
  id: string;
  document_id: string;
  author_user_id: string;
  author_name: string;
  author_role_in_doc: string | null;
  text: string;
  parent_comment_id: string | null;
  comment_type: string;
  edited_at: string | null;
  created_at: string;
  deleted_at: string | null;
};
const time = (value: string) =>
  new Date(
    value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'),
  ).toISOString();
@Injectable()
export class DocumentCommentsV2 {
  constructor(
    private readonly documents: DocumentsV2,
    private readonly identity: IdentityV2,
  ) {}
  private async document(db: Sql, id: string, user: IdentityUser) {
    const [doc] = await rows<DocumentRow>(
      db,
      'SELECT id,dept_key,status,title,author_user_id,reviewer_user_id FROM document WHERE id=? AND deleted_at IS NULL FOR UPDATE',
      [id],
    );
    if (!doc || !canRead(user, doc))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    if (user.role === 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자는 댓글을 작성하거나 변경할 수 없습니다.');
    return doc;
  }
  private async comment(db: Sql, id: string) {
    const [row] = await rows<CommentRow>(
      db,
      'SELECT *,CAST(id AS CHAR) AS id,CAST(parent_comment_id AS CHAR) AS parent_comment_id FROM comment WHERE id=?',
      [id],
    );
    if (!row) fail(404, 'COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다.');
    return row;
  }
  private response(row: CommentRow) {
    return documentCommentSchema.parse({
      id: row.id,
      document_id: row.document_id,
      author: { id: row.author_user_id, name: row.author_name },
      author_role: row.author_role_in_doc,
      text: row.text,
      parent_id: row.parent_comment_id,
      comment_type: row.comment_type,
      deleted: !!row.deleted_at,
      edited_at: row.edited_at ? time(row.edited_at) : null,
      created_at: time(row.created_at),
    });
  }
  async create(req: Request, id: string, input: CreateDocumentCommentRequest) {
    const user = await this.identity.session(req);
    return transaction(this.documents.db, async (db) => {
      const doc = await this.document(db, id, user);
      if (input.parent_id) {
        if (user.id !== doc.author_user_id)
          fail(403, 'FORBIDDEN', '문서 작성자만 답글을 남길 수 있습니다.');
        const parent = await this.comment(db, input.parent_id);
        if (parent.document_id !== id || parent.deleted_at)
          fail(
            404,
            'COMMENT_NOT_FOUND',
            '답글을 남길 댓글을 찾을 수 없습니다.',
          );
        if (parent.parent_comment_id)
          fail(
            400,
            'INVALID_PARENT',
            '최상위 댓글에만 답글을 남길 수 있습니다.',
          );
        const replies = await rows(
          db,
          'SELECT id FROM comment WHERE document_id=? AND parent_comment_id=? AND deleted_at IS NULL',
          [id, parent.id],
        );
        if (replies.length)
          fail(409, 'REPLY_LIMIT', '댓글마다 답글 하나만 남길 수 있습니다.');
      }
      const cc = await rows<{ id: string }>(
        db,
        'SELECT cc_user_id AS id FROM document_cc WHERE document_id=?',
        [id],
      );
      const role =
        user.id === doc.author_user_id
          ? 'author'
          : user.id === doc.reviewer_user_id
            ? 'reviewer'
            : cc.some((person) => person.id === user.id)
              ? 'cc'
              : null;
      const ids = [
        ...new Set([
          doc.author_user_id,
          ...(doc.reviewer_user_id ? [doc.reviewer_user_id] : []),
          ...cc.map((person) => person.id),
        ]),
      ];
      const people: Awaited<ReturnType<IdentityV2['people']>> = [];
      for (let offset = 0; offset < ids.length; offset += 100)
        people.push(
          ...(await this.identity.people(ids.slice(offset, offset + 100))),
        );
      await write(
        db,
        "INSERT INTO comment(document_id,author_user_id,author_name,author_role_in_doc,text,parent_comment_id,comment_type) VALUES (?,?,?,?,?,?,'general')",
        [id, user.id, user.name, role, input.text, input.parent_id ?? null],
      );
      // The driver's numeric insertId can lose precision; read the connection-local ID as text.
      const [inserted] = await rows<{ id: string }>(
        db,
        'SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id',
      );
      for (const person of new Map(
        people.map((person) => [person.id, person]),
      ).values()) {
        if (
          !person.is_active ||
          person.department_key !== doc.dept_key ||
          !person.notification_preferences.comments
        )
          continue;
        await write(
          db,
          "INSERT INTO notification(recipient_user_id,document_id,document_title,type) VALUES (?,?,?,'comment')",
          [person.id, id, doc.title],
        );
      }
      return this.response(await this.comment(db, inserted.id));
    });
  }
  async change(req: Request, id: string, text?: string) {
    const user = await this.identity.session(req);
    const found = await this.comment(this.documents.db, id);
    return transaction(this.documents.db, async (db) => {
      await this.document(db, found.document_id, user);
      const row = await this.comment(db, id);
      if (row.author_user_id !== user.id)
        fail(403, 'FORBIDDEN', '본인이 작성한 댓글만 변경할 수 있습니다.');
      if (text === undefined) {
        if (row.comment_type === 'rejection')
          fail(403, 'FORBIDDEN', '반려 사유 댓글은 삭제할 수 없습니다.');
        if (!row.deleted_at)
          await write(
            db,
            "UPDATE comment SET deleted_at=UTC_TIMESTAMP(3),text='삭제된 댓글입니다.' WHERE id=?",
            [id],
          );
        return;
      }
      if (row.deleted_at)
        fail(404, 'COMMENT_NOT_FOUND', '댓글을 찾을 수 없습니다.');
      await write(
        db,
        'UPDATE comment SET text=?,edited_at=UTC_TIMESTAMP(3) WHERE id=?',
        [text, id],
      );
      return this.response(await this.comment(db, id));
    });
  }
}
