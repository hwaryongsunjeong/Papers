import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  parse,
  fail,
  rows,
  write,
  transaction,
  name,
  uuid,
  version,
  pageQuery,
  cursor,
  page,
} from '@papers/server';
import { Documents } from './documents.js';
import { content, type Content } from './content.js';
const schema = z
  .object({
    name,
    description: z.string().trim().max(1000).default(''),
    category: z.string().trim().min(1).max(80),
    content: z.unknown(),
    reportType: z.string().max(80).default('custom'),
    requiredFields: z
      .array(z.enum(['title', 'body', 'reviewerId']))
      .max(3)
      .default(['title']),
  })
  .strict();
type Item = {
  id: string;
  company_id: string | null;
  name: string;
  description: string;
  category: string;
  content_json: Content;
  version: number;
  author_id: string | null;
  report_type?: string;
  required_fields_json?: string[];
};
const table = (kind: string) =>
  kind === 'templates'
    ? 'templates'
    : kind === 'blocks'
      ? 'reusable_blocks'
      : fail(404, 'NOT_FOUND', '항목을 찾을 수 없습니다.');
const output = (item: Item) => ({
  id: item.id,
  companyId: item.company_id,
  name: item.name,
  description: item.description,
  category: item.category,
  content: item.content_json,
  version: item.version,
  authorId: item.author_id,
  reportType: item.report_type,
  requiredFields: item.required_fields_json,
  readOnly: item.company_id === null,
});
@Injectable()
export class Catalog {
  constructor(private readonly docs: Documents) {}
  async list(req: Request, spaceId: string, kind: string) {
    const t = table(kind),
      a = await this.docs.actor(req, spaceId),
      q = parse(pageQuery, req.query);
    const items = await rows<Item>(
      this.docs.db,
      `SELECT * FROM ${t} WHERE (company_id=? OR company_id IS NULL) AND id>? AND (LOCATE(?,name)>0 OR LOCATE(?,description)>0) AND (? IS NULL OR category=?) ORDER BY id LIMIT ?`,
      [
        a.space.companyId,
        cursor(q.cursor),
        q.q,
        q.q,
        q.category ?? null,
        q.category ?? null,
        q.limit + 1,
      ],
    );
    return page(items.map(output), q.limit);
  }
  async read(req: Request, spaceId: string, kind: string, id: string) {
    parse(uuid, id);
    const a = await this.docs.actor(req, spaceId);
    const [item] = await rows<Item>(
      this.docs.db,
      `SELECT * FROM ${table(kind)} WHERE id=? AND (company_id=? OR company_id IS NULL)`,
      [id, a.space.companyId],
    );
    if (!item) fail(404, 'CATALOG_NOT_FOUND', '양식을 찾을 수 없습니다.');
    return output(item);
  }
  async create(req: Request, spaceId: string, kind: string, input: unknown) {
    const t = table(kind),
      a = await this.docs.actor(req, spaceId),
      b = parse(schema, input),
      body = content(b.content);
    return transaction(this.docs.db, async (db) => {
      const id = randomUUID();
      if (t === 'templates')
        await write(
          db,
          "INSERT INTO templates (id,company_id,scope,name,description,category,report_type,required_fields_json,content_json,author_id) VALUES (?,?,'company',?,?,?,?,?,?,?)",
          [
            id,
            a.space.companyId,
            b.name,
            b.description,
            b.category,
            b.reportType,
            JSON.stringify(b.requiredFields),
            JSON.stringify(body),
            a.user.id,
          ],
        );
      else
        await write(
          db,
          'INSERT INTO reusable_blocks (id,company_id,name,description,category,content_json,author_id) VALUES (?,?,?,?,?,?,?)',
          [
            id,
            a.space.companyId,
            b.name,
            b.description,
            b.category,
            JSON.stringify(body),
            a.user.id,
          ],
        );
      await this.docs.audit(db, a, kind + '.create', id);
      const [item] = await rows<Item>(db, `SELECT * FROM ${t} WHERE id=?`, [
        id,
      ]);
      return output(item);
    });
  }
  async patch(
    req: Request,
    spaceId: string,
    kind: string,
    id: string,
    input: unknown,
  ) {
    parse(uuid, id);
    const t = table(kind),
      a = await this.docs.actor(req, spaceId),
      b = parse(schema.partial().extend({ version }).strict(), input);
    return transaction(this.docs.db, async (db) => {
      const [item] = await rows<Item>(
        db,
        `SELECT * FROM ${t} WHERE id=? AND company_id=? FOR UPDATE`,
        [id, a.space.companyId],
      );
      if (!item)
        fail(404, 'CATALOG_NOT_FOUND', '수정 가능한 양식을 찾을 수 없습니다.');
      if (
        item.author_id !== a.user.id &&
        !a.space.isAdministrator &&
        a.space.role !== 'admin'
      )
        fail(
          403,
          'CATALOG_OWNER_REQUIRED',
          '작성자 또는 관리자만 변경할 수 있습니다.',
        );
      if (item.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '다른 변경이 먼저 저장됐습니다.');
      const body =
        b.content === undefined ? item.content_json : content(b.content);
      await write(
        db,
        `UPDATE ${t} SET name=?,description=?,category=?,content_json=?,version=version+1 WHERE id=? AND version=?`,
        [
          b.name ?? item.name,
          b.description ?? item.description,
          b.category ?? item.category,
          JSON.stringify(body),
          id,
          b.version,
        ],
      );
      if (t === 'templates')
        await write(
          db,
          'UPDATE templates SET report_type=?,required_fields_json=? WHERE id=?',
          [
            b.reportType ?? item.report_type ?? 'custom',
            JSON.stringify(b.requiredFields ?? item.required_fields_json ?? []),
            id,
          ],
        );
      await this.docs.audit(db, a, kind + '.update', id);
      const [updated] = await rows<Item>(db, `SELECT * FROM ${t} WHERE id=?`, [
        id,
      ]);
      return output(updated);
    });
  }
  async remove(
    req: Request,
    spaceId: string,
    kind: string,
    id: string,
    input: unknown,
  ) {
    parse(uuid, id);
    const t = table(kind),
      a = await this.docs.actor(req, spaceId),
      b = parse(z.object({ version }).strict(), input);
    return transaction(this.docs.db, async (db) => {
      const [item] = await rows<Item>(
        db,
        `SELECT * FROM ${t} WHERE id=? AND company_id=? FOR UPDATE`,
        [id, a.space.companyId],
      );
      if (!item) fail(404, 'CATALOG_NOT_FOUND', '양식을 찾을 수 없습니다.');
      if (
        item.author_id !== a.user.id &&
        !a.space.isAdministrator &&
        a.space.role !== 'admin'
      )
        fail(
          403,
          'CATALOG_OWNER_REQUIRED',
          '작성자 또는 관리자만 삭제할 수 있습니다.',
        );
      if (item.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '다른 변경이 먼저 저장됐습니다.');
      await write(db, `DELETE FROM ${t} WHERE id=? AND version=?`, [
        id,
        b.version,
      ]);
      await this.docs.audit(db, a, kind + '.delete', id);
      return { ok: true };
    });
  }
}
