import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { z } from 'zod';
import {
  database,
  rows,
  write,
  transaction,
  digest,
  fail,
  type Sql,
} from '@papers/server';
import {
  documentSchema,
  documentSummarySchema,
  documentBodySchema,
  documentsResponseSchema,
  type IdentityUser,
  type CreateDocumentRequest,
  type UpdateDocumentRequest,
  type DocumentsQuery,
} from '@papers/schemas';
import { plainText } from '../content.js';
import { IdentityV2 } from './identity.js';

type Row = {
  id: string;
  dept_key: string;
  kind: string;
  status: string;
  title: string;
  priority: string | null;
  author_user_id: string;
  author_name: string;
  reviewer_user_id: string | null;
  reviewer_name: string | null;
  confirmer_user_id: string | null;
  confirmer_name: string | null;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
  rejection_reason: string | null;
  version: number;
  body_blocks: unknown;
  report_data: unknown;
  template_id: string | null;
  starred: number;
  deleted_at: string | null;
};
const time = (value: string) =>
  new Date(
    value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'),
  ).toISOString();
const json = (value: unknown) =>
  typeof value === 'string' ? JSON.parse(value) : value;
const rank =
  "CASE d.priority WHEN 'high' THEN 3 WHEN 'normal' THEN 2 WHEN 'low' THEN 1 ELSE 0 END";
export const canRead = (
  user: Pick<IdentityUser, 'role' | 'department_key'>,
  row: Pick<Row, 'dept_key' | 'status'>,
) =>
  user.role === 'ADMIN'
    ? row.status === 'confirmed'
    : user.department_key === row.dept_key;
export const canEdit = (
  user: IdentityUser,
  row: Pick<Row, 'dept_key' | 'status' | 'kind'>,
) =>
  user.role !== 'ADMIN' &&
  user.department_key === row.dept_key &&
  row.kind === 'general' &&
  ['draft', 'rejected'].includes(row.status);
@Injectable()
export class DocumentsV2 implements OnModuleDestroy {
  readonly db = database('document');
  constructor(private readonly identity: IdentityV2) {}
  async onModuleDestroy() {
    await this.db.end();
  }
  summary(row: Row, user: IdentityUser) {
    const editable = canEdit(user, row);
    return documentSummarySchema.parse({
      id: row.id,
      department_key: row.dept_key,
      kind: row.kind,
      status: row.status,
      title: row.title,
      priority: row.priority,
      author: { id: row.author_user_id, name: row.author_name },
      reviewer: row.reviewer_user_id
        ? { id: row.reviewer_user_id, name: row.reviewer_name }
        : null,
      updated_at: time(row.updated_at),
      starred: !!row.starred,
      editable,
      actions: editable
        ? ['request_review']
        : user.role === 'LEAD' &&
            row.dept_key === user.department_key &&
            row.status === 'review'
          ? ['approve', 'reject']
          : [],
    });
  }
  private async detail(db: Sql, row: Row, user: IdentityUser) {
    const cc = await rows<{ id: string; name: string }>(
      db,
      'SELECT cc_user_id AS id,cc_name AS name FROM document_cc WHERE document_id=? ORDER BY cc_user_id',
      [row.id],
    );
    const envelope = json(row.body_blocks) as {
      version: number;
      sections: { heading: string; blocks: unknown[] }[];
    } | null;
    return documentSchema.parse({
      ...this.summary(row, user),
      body: envelope
        ? envelope.sections.flatMap((section) => section.blocks)
        : null,
      report_data: json(row.report_data),
      cc,
      template_id: row.template_id === null ? null : String(row.template_id),
      created_at: time(row.created_at),
      confirmed_by: row.confirmer_user_id
        ? { id: row.confirmer_user_id, name: row.confirmer_name }
        : null,
      confirmed_at: row.confirmed_at ? time(row.confirmed_at) : null,
      rejection_reason: row.rejection_reason,
      version: row.version,
    });
  }
  private async read(db: Sql, id: string, user: IdentityUser, lock = false) {
    const [row] = await rows<Row>(
      db,
      `SELECT d.*,CAST(d.template_id AS CHAR) AS template_id,EXISTS(SELECT 1 FROM document_star s WHERE s.document_id=d.id AND s.user_id=?) AS starred FROM document d WHERE d.id=? AND d.deleted_at IS NULL ${lock ? 'FOR UPDATE' : ''}`,
      [user.id, id],
    );
    if (!row || !canRead(user, row))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    return row;
  }
  async get(req: Request, id: string) {
    const user = await this.identity.session(req);
    return this.detail(this.db, await this.read(this.db, id, user), user);
  }
  async list(req: Request, query: DocumentsQuery) {
    const user = await this.identity.session(req);
    const where = ['d.deleted_at IS NULL'];
    const params: (string | number)[] = [];
    if (user.role === 'ADMIN') where.push("d.status='confirmed'");
    else {
      where.push('d.dept_key=?');
      params.push(user.department_key);
    }
    for (const [field, value] of [
      ['dept_key', query.department_key],
      ['kind', query.kind],
      ['author_user_id', query.author_id],
      ['reviewer_user_id', query.reviewer_id],
    ] as const)
      if (value !== undefined) {
        where.push(`d.${field}=?`);
        params.push(value);
      }
    if (query.status?.length) {
      where.push(`d.status IN (${query.status.map(() => '?').join(',')})`);
      params.push(...query.status);
    }
    if (query.q) {
      where.push('(LOCATE(?,d.title)>0 OR LOCATE(?,d.body_text)>0)');
      params.push(query.q, query.q);
    }
    if (query.starred) {
      where.push(
        'EXISTS(SELECT 1 FROM document_star s WHERE s.document_id=d.id AND s.user_id=?)',
      );
      params.push(user.id);
    }
    const { cursor, limit, ...filters } = query;
    const fingerprint = digest(JSON.stringify({ user: user.id, filters }));
    const field =
      query.sort === 'title:asc'
        ? 'd.title'
        : query.sort === 'priority:desc'
          ? rank
          : 'd.updated_at';
    const direction = query.sort === 'title:asc' ? 'ASC' : 'DESC';
    const compare = direction === 'ASC' ? '>' : '<';
    if (cursor) {
      let point;
      try {
        point = z
          .object({
            id: z.uuid(),
            value: z.union([
              z.string().max(120),
              z.number().int().min(0).max(3),
            ]),
            fingerprint: z.literal(fingerprint),
          })
          .parse(JSON.parse(Buffer.from(cursor, 'base64url').toString()));
      } catch {
        fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
      }
      if (
        query.sort === 'updated_at:desc' &&
        !z
          .string()
          .regex(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{3}$/)
          .safeParse(point.value).success
      )
        fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
      if (
        (query.sort === 'priority:desc') !==
        (typeof point.value === 'number')
      )
        fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
      where.push(`(${field}${compare}? OR (${field}=? AND d.id${compare}?))`);
      params.push(point.value, point.value, point.id);
    }
    const found = await rows<Row & { sort_value: string | number }>(
      this.db,
      `SELECT d.*,${field} AS sort_value,EXISTS(SELECT 1 FROM document_star s WHERE s.document_id=d.id AND s.user_id=?) AS starred FROM document d WHERE ${where.join(' AND ')} ORDER BY ${field} ${direction},d.id ${direction} LIMIT ${limit + 1}`,
      [user.id, ...params],
    );
    const page = found.slice(0, limit);
    const last = page.at(-1);
    return documentsResponseSchema.parse({
      items: page.map((row) => this.summary(row, user)),
      next_cursor:
        found.length > limit && last
          ? Buffer.from(
              JSON.stringify({
                id: last.id,
                value: last.sort_value,
                fingerprint,
              }),
            ).toString('base64url')
          : null,
    });
  }
  private async references(
    user: IdentityUser,
    input: { reviewer_id?: string | null; cc_ids?: string[] },
  ) {
    const ids = [
      ...new Set([
        ...(input.reviewer_id ? [input.reviewer_id] : []),
        ...(input.cc_ids ?? []),
      ]),
    ];
    if (ids.length > 100)
      fail(
        400,
        'INVALID_INPUT',
        '리뷰어와 참조자는 합계 100명까지 지정할 수 있습니다.',
      );
    const people = await this.identity.people(ids);
    for (const id of ids) {
      const person = people.find((person) => person.id === id);
      if (
        !person ||
        !person.is_active ||
        person.department_key !== user.department_key ||
        person.role === 'ADMIN' ||
        (id === input.reviewer_id && person.role !== 'LEAD')
      )
        fail(
          400,
          'INVALID_INPUT',
          '리뷰어는 같은 부서 팀장, 참조자는 같은 부서 구성원만 지정할 수 있습니다.',
        );
    }
    return people;
  }
  private async cc(
    db: Sql,
    id: string,
    ids: string[],
    people: Awaited<ReturnType<IdentityV2['people']>>,
  ) {
    await write(db, 'DELETE FROM document_cc WHERE document_id=?', [id]);
    for (const userId of ids)
      await write(
        db,
        'INSERT INTO document_cc(document_id,cc_user_id,cc_name) VALUES (?,?,?)',
        [id, userId, people.find((person) => person.id === userId)!.name],
      );
  }
  private async event(
    db: Sql,
    row: Row,
    change: 'created' | 'updated' | 'status_changed' | 'deleted',
  ) {
    await write(
      db,
      'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES (?,?,?,?)',
      [
        randomUUID(),
        'document.document.changed',
        row.id,
        JSON.stringify({
          document_id: row.id,
          version: row.version,
          change,
          department_key: row.dept_key,
          kind: row.kind,
          status: row.status,
          deleted: change === 'deleted',
        }),
      ],
    );
  }
  private body(blocks: unknown) {
    const parsed = documentBodySchema.parse(blocks);
    // API Block[] is preserved exactly; storage retains a versioned section envelope.
    return JSON.stringify({
      version: 1,
      sections: [{ heading: '', blocks: parsed }],
    });
  }
  async create(req: Request, input: CreateDocumentRequest) {
    const user = await this.identity.session(req);
    if (user.role === 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자는 문서를 작성할 수 없습니다.');
    const people = await this.references(user, input);
    return transaction(this.db, async (db) => {
      let body = input.body ?? [];
      if (input.template_id) {
        const [template] = await rows<{ content_blocks: unknown }>(
          db,
          "SELECT content_blocks FROM library_item WHERE id=? AND item_type='template' AND deleted_at IS NULL AND (scope='common' OR scope=? OR (scope='personal' AND author_user_id=?)) FOR SHARE",
          [input.template_id, user.department_key, user.id],
        );
        if (!template) fail(400, 'INVALID_INPUT', '사용할 수 없는 양식입니다.');
        if (input.body === undefined)
          body = documentBodySchema.parse(json(template.content_blocks));
        await write(
          db,
          'INSERT INTO library_recent_use(user_id,library_item_id,department_key) VALUES (?,?,?) ON DUPLICATE KEY UPDATE used_at=UTC_TIMESTAMP(3)',
          [user.id, input.template_id, user.department_key],
        );
      }
      const id = randomUUID();
      const reviewer = people.find((person) => person.id === input.reviewer_id);
      await write(
        db,
        'INSERT INTO document(id,dept_key,title,body_blocks,body_text,priority,reviewer_user_id,reviewer_name,template_id,author_user_id,author_name) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [
          id,
          user.department_key,
          input.title,
          this.body(body),
          plainText(body),
          input.priority ?? null,
          input.reviewer_id ?? null,
          reviewer?.name ?? null,
          input.template_id ?? null,
          user.id,
          user.name,
        ],
      );
      await this.cc(db, id, input.cc_ids ?? [], people);
      const row = await this.read(db, id, user);
      await this.event(db, row, 'created');
      return this.detail(db, row, user);
    });
  }
  async update(req: Request, id: string, input: UpdateDocumentRequest) {
    const user = await this.identity.session(req);
    const visible = await this.read(this.db, id, user);
    if (user.role === 'ADMIN')
      fail(403, 'FORBIDDEN', '관리자는 문서를 수정할 수 없습니다.');
    if (!canEdit(user, visible))
      fail(
        409,
        'DOCUMENT_LOCKED',
        '검토·확정 문서 또는 자동 생성 문서는 수정할 수 없습니다.',
      );
    const people = await this.references(user, input);
    return transaction(this.db, async (db) => {
      const row = await this.read(db, id, user, true);
      if (!canEdit(user, row))
        fail(
          409,
          'DOCUMENT_LOCKED',
          '현재 문서 상태에서는 수정할 수 없습니다.',
        );
      if (input.version !== row.version)
        fail(
          409,
          'VERSION_CONFLICT',
          '다른 사람이 문서를 수정했습니다. 최신 문서를 확인해 주세요.',
        );
      const updates = ['version=version+1', 'updated_at=UTC_TIMESTAMP(3)'];
      const args: (string | number | null)[] = [];
      const set = (key: string, value: string | null) => {
        updates.push(`${key}=?`);
        args.push(value);
      };
      if (input.title !== undefined) set('title', input.title);
      if (input.body !== undefined) {
        set('body_blocks', this.body(input.body));
        set('body_text', plainText(input.body));
      }
      if (input.priority !== undefined) set('priority', input.priority);
      if (input.reviewer_id !== undefined) {
        set('reviewer_user_id', input.reviewer_id);
        set(
          'reviewer_name',
          people.find((person) => person.id === input.reviewer_id)?.name ??
            null,
        );
      }
      if (input.cc_ids !== undefined)
        await this.cc(db, id, input.cc_ids, people);
      await write(db, `UPDATE document SET ${updates.join(',')} WHERE id=?`, [
        ...args,
        id,
      ]);
      const updated = await this.read(db, id, user);
      await this.event(db, updated, 'updated');
      return this.detail(db, updated, user);
    });
  }
  async transition(
    req: Request,
    id: string,
    action: 'request_review' | 'approve' | 'reject',
    input: { version: number; reason?: string },
  ) {
    const user = await this.identity.session(req);
    await this.read(this.db, id, user);
    if (
      user.role === 'ADMIN' ||
      (action !== 'request_review' && user.role !== 'LEAD')
    )
      fail(403, 'FORBIDDEN', '이 상태를 변경할 권한이 없습니다.');
    return transaction(this.db, async (db) => {
      const row = await this.read(db, id, user, true);
      if (row.version !== input.version)
        fail(
          409,
          'VERSION_CONFLICT',
          '다른 사람이 문서를 변경했습니다. 최신 문서를 확인해 주세요.',
        );
      const allowed =
        action === 'request_review' ? ['draft', 'rejected'] : ['review'];
      if (
        (action === 'request_review' && row.kind !== 'general') ||
        !allowed.includes(row.status)
      )
        fail(
          409,
          'INVALID_TRANSITION',
          '현재 문서 상태에서는 이 작업을 할 수 없습니다.',
        );
      const next =
        action === 'request_review'
          ? 'review'
          : action === 'approve'
            ? 'confirmed'
            : 'rejected';
      const reason = action === 'reject' ? input.reason! : null;
      const cc = await rows<{ id: string }>(
        db,
        'SELECT cc_user_id AS id FROM document_cc WHERE document_id=?',
        [id],
      );
      const recipientIds = [
        ...new Set([row.author_user_id, ...cc.map((person) => person.id)]),
      ];
      // Resolve people through Identity, never by reading its database. A failure rolls back the transition.
      let people: Awaited<ReturnType<IdentityV2['people']>> = [];
      if (action === 'request_review') {
        people = row.reviewer_user_id
          ? await this.identity.people([row.reviewer_user_id])
          : await this.identity.departmentLeads(row.dept_key);
        if (
          row.reviewer_user_id &&
          !people.some(
            (person) =>
              person.id === row.reviewer_user_id &&
              person.is_active &&
              person.role === 'LEAD' &&
              person.department_key === row.dept_key,
          )
        )
          fail(
            400,
            'INVALID_REVIEWER',
            '지정된 리뷰어가 더 이상 검토할 수 없습니다. 리뷰어를 변경해 주세요.',
          );
        people = people.filter((person) => person.role === 'LEAD');
      } else {
        for (let offset = 0; offset < recipientIds.length; offset += 100)
          people.push(
            ...(await this.identity.people(
              recipientIds.slice(offset, offset + 100),
            )),
          );
      }
      await write(
        db,
        `UPDATE document SET status=?,rejection_reason=?,confirmer_user_id=?,confirmer_name=?,confirmed_at=${action === 'approve' ? 'UTC_TIMESTAMP(3)' : 'NULL'},version=version+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?`,
        [
          next,
          reason,
          action === 'approve' ? user.id : null,
          action === 'approve' ? user.name : null,
          id,
        ],
      );
      await write(
        db,
        'INSERT INTO document_status_history(document_id,prev_status,new_status,actor_user_id,actor_name,rejection_reason) VALUES (?,?,?,?,?,?)',
        [id, row.status, next, user.id, user.name, reason],
      );
      if (action === 'reject') {
        const role =
          user.id === row.author_user_id
            ? 'author'
            : user.id === row.reviewer_user_id
              ? 'reviewer'
              : cc.some((person) => person.id === user.id)
                ? 'cc'
                : null;
        await write(
          db,
          "INSERT INTO comment(document_id,author_user_id,author_name,author_role_in_doc,text,comment_type) VALUES (?,?,?,?,?,'rejection')",
          [id, user.id, user.name, role, reason],
        );
      }
      for (const person of new Map(
        people.map((person) => [person.id, person]),
      ).values()) {
        if (
          !person.is_active ||
          person.department_key !== row.dept_key ||
          !person.notification_preferences.review
        )
          continue;
        await write(
          db,
          'INSERT INTO notification(recipient_user_id,document_id,document_title,type) VALUES (?,?,?,?)',
          [
            person.id,
            id,
            row.title,
            action === 'request_review' ? 'review-request' : action,
          ],
        );
      }
      const updated = await this.read(db, id, user);
      await this.event(db, updated, 'status_changed');
      return this.detail(db, updated, user);
    });
  }
  async remove(req: Request, id: string) {
    const user = await this.identity.session(req);
    await transaction(this.db, async (db) => {
      const row = await this.read(db, id, user, true);
      if (user.role === 'ADMIN' || row.author_user_id !== user.id)
        fail(403, 'FORBIDDEN', '본인이 작성한 문서만 삭제할 수 있습니다.');
      if (row.kind !== 'general' || row.status !== 'draft')
        fail(
          409,
          'DOCUMENT_LOCKED',
          '작성 중인 일반 문서만 삭제할 수 있습니다.',
        );
      await write(
        db,
        'UPDATE document SET deleted_at=UTC_TIMESTAMP(3),deleted_by=?,version=version+1,updated_at=UTC_TIMESTAMP(3) WHERE id=?',
        [user.id, id],
      );
      await this.event(db, { ...row, version: row.version + 1 }, 'deleted');
    });
  }
  async star(req: Request, id: string, starred: boolean) {
    const user = await this.identity.session(req);
    await transaction(this.db, async (db) => {
      await this.read(db, id, user, true);
      if (starred)
        await write(
          db,
          'INSERT INTO document_star(document_id,user_id) VALUES (?,?) ON DUPLICATE KEY UPDATE user_id=?',
          [id, user.id, user.id],
        );
      else
        await write(
          db,
          'DELETE FROM document_star WHERE document_id=? AND user_id=?',
          [id, user.id],
        );
    });
  }
}
