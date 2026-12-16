import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { database, rows, fail, digest, equal, type Sql } from '@papers/server';
import {
  indexContentSchema,
  indexDocumentsResponseSchema,
  documentSubjectSchema,
  type DocumentSubject,
  type IndexDocumentsQuery,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { canRead } from '../v2/documents.js';
import { internalKey } from './access.js';
type Row = {
  id: string;
  dept_key: string;
  status: string;
  kind: string;
  title: string;
  version: number;
  updated_at: string;
  deleted_at: string | null;
  body_text: string | null;
  report_data: unknown;
};
const time = (v: string) =>
  new Date(v.replace(' ', 'T') + (v.endsWith('Z') ? '' : 'Z')).toISOString();
const cursorSchema = z.strictObject({
  filter: z.string(),
  at: z.iso.datetime(),
  id: z.uuid(),
});
export function indexText(
  row: Pick<Row, 'deleted_at' | 'body_text' | 'report_data' | 'title'>,
) {
  if (row.deleted_at) return '';
  if (row.body_text?.trim()) return row.body_text;
  if (row.report_data)
    return JSON.stringify(
      typeof row.report_data === 'string'
        ? JSON.parse(row.report_data)
        : row.report_data,
    );
  // A valid empty draft must not fail the indexer's nonempty-chunk requirement.
  return row.title;
}
function item(row: Row) {
  return {
    id: row.id,
    version: row.version,
    department_key: row.dept_key,
    status: row.status,
    updated_at: time(row.updated_at),
    deleted: row.deleted_at !== null,
    approved: row.status === 'confirmed',
    deleted_at: row.deleted_at ? time(row.deleted_at) : null,
  };
}
@Injectable()
export class InternalDocuments implements OnModuleDestroy {
  private readonly db = database('document');
  constructor(private readonly identity: IdentityV2) {}
  async onModuleDestroy() {
    await this.db.end();
  }
  async health() {
    await rows(this.db, 'SELECT 1');
    return { status: 'ok' };
  }
  async content(id: string) {
    const [row] = await rows<Row>(
      this.db,
      'SELECT * FROM document WHERE id=?',
      [id],
    );
    if (!row) fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    return indexContentSchema.parse({
      ...item(row),
      title: row.title,
      kind: row.kind,
      text: indexText(row),
    });
  }
  async list(query: IndexDocumentsQuery) {
    const includeDeleted =
      query.include_deleted ?? query.includeDeleted ?? true;
    const filter = digest(
      JSON.stringify([includeDeleted, query.updated_after ?? null]),
    );
    const conditions: string[] = [],
      args: (string | number)[] = [];
    if (!includeDeleted) conditions.push('deleted_at IS NULL');
    if (query.updated_after) {
      conditions.push('updated_at > ?');
      args.push(
        new Date(query.updated_after)
          .toISOString()
          .slice(0, 23)
          .replace('T', ' '),
      );
    }
    if (query.cursor) {
      try {
        const [raw, signature, extra] = query.cursor.split('.');
        if (extra || !signature || !equal(signature, this.sign(raw)))
          throw new Error();
        const cursor = cursorSchema.parse(
          JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')),
        );
        if (cursor.filter !== filter) throw new Error();
        const at = cursor.at.slice(0, 23).replace('T', ' ');
        conditions.push('(updated_at > ? OR (updated_at = ? AND id > ?))');
        args.push(at, at, cursor.id);
      } catch {
        fail(400, 'INVALID_CURSOR', '목록 커서가 올바르지 않습니다.');
      }
    }
    const page = await rows<Row>(
      this.db,
      `SELECT id,dept_key,status,version,updated_at,deleted_at FROM document ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''} ORDER BY updated_at,id LIMIT ${query.limit + 1}`,
      args,
    );
    const selected = page.slice(0, query.limit),
      last = selected.at(-1);
    let next: string | null = null;
    if (page.length > query.limit && last) {
      const raw = Buffer.from(
        JSON.stringify({ filter, at: time(last.updated_at), id: last.id }),
      ).toString('base64url');
      next = raw + '.' + this.sign(raw);
    }
    return indexDocumentsResponseSchema.parse({
      items: selected.map(item),
      next_cursor: next,
    });
  }
  private sign(value: string) {
    return createHmac('sha256', internalKey('indexer'))
      .update(value)
      .digest('hex');
  }
  async subject(id: string, claimed?: DocumentSubject) {
    const users = await this.identity.people([id]);
    const user = users.find((user) => user.id === id);
    if (!user?.is_active)
      fail(403, 'SUBJECT_UNAVAILABLE', '사용자의 권한을 확인할 수 없습니다.');
    const parsed = documentSubjectSchema.safeParse({
      id: user.id,
      role: user.role,
      department_key: user.department_key,
    });
    if (!parsed.success)
      fail(503, 'IDENTITY_UNAVAILABLE', '사용자의 권한을 확인할 수 없습니다.');
    if (
      claimed &&
      (claimed.role !== user.role ||
        claimed.department_key !== user.department_key)
    )
      fail(
        403,
        'SUBJECT_MISMATCH',
        '현재 사용자 정보와 요청이 일치하지 않습니다.',
      );
    return parsed.data;
  }
  private async readableRows(db: Sql, ids: string[], user: DocumentSubject) {
    const unique = [...new Set(ids)];
    return (
      await rows<Row>(
        db,
        `SELECT * FROM document WHERE deleted_at IS NULL AND id IN (${unique.map(() => '?').join(',')})`,
        unique,
      )
    ).filter((row) => canRead(user, row));
  }
  async readable(user: DocumentSubject, ids: string[]) {
    const current = await this.subject(user.id, user);
    return {
      readable: (await this.readableRows(this.db, ids, current)).map((row) => ({
        id: row.id,
        title: row.title,
        version: row.version,
      })),
    };
  }
  async checkMany(id: string, ids: string[]) {
    const current = await this.subject(id);
    const allowed = new Map(
      (await this.readableRows(this.db, ids, current)).map((row) => [
        row.id,
        row,
      ]),
    );
    return {
      results: Object.fromEntries(
        [...new Set(ids)].map((id) => {
          const row = allowed.get(id);
          return [
            id,
            row
              ? {
                  allowed: true,
                  version: row.version,
                  content_hash: digest(indexText(row)),
                }
              : { allowed: false },
          ];
        }),
      ),
    };
  }
  async contentByTitles(id: string, titles: string[]) {
    const current = await this.subject(id);
    const all = (
      await rows<Row>(
        this.db,
        'SELECT * FROM document WHERE deleted_at IS NULL',
      )
    ).filter((row) => canRead(current, row));
    const documents = [];
    for (const rawTitle of titles) {
      const needle = rawTitle.trim().toLowerCase();
      let matches = all.filter((r) => r.title.trim().toLowerCase() === needle);
      if (matches.length === 0) {
        matches = all.filter((r) => r.title.toLowerCase().includes(needle));
      }
      if (matches.length === 0) return { status: 'no_match', documents: [] };
      if (matches.length > 1) return { status: 'ambiguous', documents: [] };
      const row = matches[0];
      const text = indexText(row);
      documents.push({
        document_id: row.id,
        version: row.version,
        title: row.title,
        content: text,
        content_hash: digest(text),
        department_key: row.dept_key,
      });
    }
    return { status: 'ready', documents };
  }
}
