import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { Sql } from '@papers/server';
import { fail, rows, write, transaction } from '@papers/server';
import {
  libraryItemSchema,
  librarySummarySchema,
  type CreateLibraryItem,
  type UpdateLibraryItem,
  type LibraryQuery,
} from '@papers/schemas';
import { IdentityV2 } from './identity.js';
import { DocumentsV2 } from './documents.js';
type User = Awaited<ReturnType<IdentityV2['session']>>;
type Row = {
  id: string;
  item_type: string;
  name: string;
  description: string;
  scope: string;
  category_label: string;
  content_blocks: unknown;
  readonly: number;
  author_user_id: string | null;
  author_name: string | null;
  favorite: number;
  version: number;
  updated_at: string;
};
@Injectable()
export class LibraryV2 {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
  ) {}
  private visible(user: User) {
    return [user.department_key ?? '', user.id];
  }
  private select = `SELECT i.*,CAST(i.id AS CHAR) AS id,EXISTS(SELECT 1 FROM library_favorite f WHERE f.library_item_id=i.id AND f.user_id=?) AS favorite FROM library_item i`;
  private visibility = `i.deleted_at IS NULL AND (i.scope='common' OR i.scope=? OR (i.scope='personal' AND i.author_user_id=?))`;
  private dto(row: Row) {
    return libraryItemSchema.parse({
      ...row,
      readonly: Boolean(row.readonly),
      favorite: Boolean(row.favorite),
      author: row.author_user_id
        ? { id: row.author_user_id, name: row.author_name ?? '구성원' }
        : null,
      content_blocks:
        typeof row.content_blocks === 'string'
          ? JSON.parse(row.content_blocks)
          : row.content_blocks,
      updated_at: new Date(
        row.updated_at.replace(' ', 'T') + 'Z',
      ).toISOString(),
    });
  }
  private async read(db: Sql, id: string, user: User, lock = false) {
    const [row] = await rows<Row>(
      db,
      `${this.select} WHERE i.id=? AND ${this.visibility} ${lock ? 'FOR UPDATE' : ''}`,
      [user.id, id, ...this.visible(user)],
    );
    if (!row) fail(404, 'NOT_FOUND', '양식을 찾을 수 없습니다.');
    return row;
  }
  async list(req: Request, query: LibraryQuery) {
    const user = await this.identity.session(req);
    const filters = [this.visibility];
    const args: (string | number)[] = [user.id, ...this.visible(user)];
    if (query.item_type) {
      filters.push('i.item_type=?');
      args.push(query.item_type);
    }
    if (query.scope) {
      filters.push('i.scope=?');
      args.push(query.scope);
    }
    if (query.q) {
      filters.push('(LOCATE(?,i.name)>0 OR LOCATE(?,i.description)>0)');
      args.push(query.q, query.q);
    }
    if (query.favorite) {
      filters.push(
        `${query.favorite === 'false' ? 'NOT ' : ''}EXISTS(SELECT 1 FROM library_favorite f WHERE f.library_item_id=i.id AND f.user_id=?)`,
      );
      args.push(user.id);
    }
    const result = await rows<Row>(
      this.documents.db,
      `${this.select} WHERE ${filters.join(' AND ')} ORDER BY i.updated_at DESC,i.id DESC`,
      args,
    );
    return {
      items: result.map((row) => librarySummarySchema.parse(this.dto(row))),
    };
  }
  async get(req: Request, id: string) {
    return this.dto(
      await this.read(this.documents.db, id, await this.identity.session(req)),
    );
  }
  private writable(user: User, scope: string) {
    if (
      user.role === 'ADMIN' ||
      !['personal', user.department_key].includes(scope)
    )
      fail(403, 'FORBIDDEN', '내 부서 또는 개인 양식만 저장할 수 있습니다.');
  }
  async save(
    req: Request,
    input: CreateLibraryItem | UpdateLibraryItem,
    id?: string,
  ) {
    const user = await this.identity.session(req);
    this.writable(user, input.scope);
    return transaction(this.documents.db, async (db) => {
      if (id) {
        const row = await this.read(db, id, user, true);
        if (row.readonly || row.author_user_id !== user.id)
          fail(403, 'FORBIDDEN', '직접 만든 양식만 수정할 수 있습니다.');
        if (!('version' in input) || row.version !== input.version)
          fail(
            409,
            'VERSION_CONFLICT',
            '양식이 변경됐습니다. 최신 내용을 다시 열어 주세요.',
          );
        await write(
          db,
          'UPDATE library_item SET name=?,description=?,scope=?,category_label=?,content_blocks=?,version=version+1 WHERE id=?',
          [
            input.name,
            input.description,
            input.scope,
            input.category_label,
            JSON.stringify(input.content_blocks),
            id,
          ],
        );
      } else {
        await write(
          db,
          'INSERT INTO library_item(item_type,name,description,scope,category_label,content_blocks,author_user_id,author_name) VALUES (?,?,?,?,?,?,?,?)',
          [
            'item_type' in input ? input.item_type : '',
            input.name,
            input.description,
            input.scope,
            input.category_label,
            JSON.stringify(input.content_blocks),
            user.id,
            user.name,
          ],
        );
        const [created] = await rows<{ id: string }>(
          db,
          'SELECT CAST(LAST_INSERT_ID() AS CHAR) AS id',
        );
        id = created.id;
      }
      return this.dto(await this.read(db, id, user));
    });
  }
  async action(
    req: Request,
    id: string,
    action: 'delete' | 'favorite' | 'unfavorite' | 'use',
    department?: string,
  ) {
    const user = await this.identity.session(req);
    await transaction(this.documents.db, async (db) => {
      const row = await this.read(db, id, user, true);
      if (action === 'delete') {
        if (
          user.role === 'ADMIN' ||
          row.readonly ||
          row.author_user_id !== user.id
        )
          fail(403, 'FORBIDDEN', '직접 만든 양식만 삭제할 수 있습니다.');
        await write(
          db,
          'UPDATE library_item SET deleted_at=CURRENT_TIMESTAMP(3),version=version+1 WHERE id=?',
          [id],
        );
      } else if (action === 'favorite')
        await write(
          db,
          'INSERT INTO library_favorite(user_id,library_item_id) VALUES (?,?) ON DUPLICATE KEY UPDATE user_id=user_id',
          [user.id, id],
        );
      else if (action === 'unfavorite')
        await write(
          db,
          'DELETE FROM library_favorite WHERE user_id=? AND library_item_id=?',
          [user.id, id],
        );
      else {
        if (user.role === 'ADMIN' || department !== user.department_key)
          fail(403, 'FORBIDDEN', '내 부서에서만 사용할 수 있습니다.');
        await write(
          db,
          'INSERT INTO library_recent_use(user_id,library_item_id,department_key) VALUES (?,?,?) ON DUPLICATE KEY UPDATE used_at=CURRENT_TIMESTAMP(3)',
          [user.id, id, department],
        );
      }
    });
  }
  async recent(
    req: Request,
    query: { department_key: string; item_type: string },
  ) {
    const user = await this.identity.session(req);
    if (user.role === 'ADMIN' || user.department_key !== query.department_key)
      fail(403, 'FORBIDDEN', '내 부서의 최근 사용만 조회할 수 있습니다.');
    const result = await rows<Row>(
      this.documents.db,
      `${this.select} JOIN library_recent_use r ON r.library_item_id=i.id AND r.user_id=? AND r.department_key=? WHERE ${this.visibility} AND i.item_type=? ORDER BY r.used_at DESC,i.id DESC LIMIT 50`,
      [
        user.id,
        user.id,
        query.department_key,
        ...this.visible(user),
        query.item_type,
      ],
    );
    return { items: result.map((row) => this.dto(row)) };
  }
}
