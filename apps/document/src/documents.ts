import { randomUUID } from 'node:crypto';
import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  database,
  rows,
  write,
  transaction,
  fail,
  parse,
  uuid,
  version,
  pageQuery,
  cursor,
  page,
  type Sql,
} from '@papers/server';
import { IdentityGateway, canUseDocuments } from './identity.js';
import { content, plainText, type Content } from './content.js';
type Actor = Awaited<ReturnType<IdentityGateway['principal']>>;
type Doc = {
  id: string;
  company_id: string;
  space_id: string;
  author_id: string;
  reviewer_id: string | null;
  parent_id: string | null;
  title: string;
  content_json: Content;
  body: string;
  status: 'draft' | 'review' | 'approved' | 'rejected';
  version: number;
  template_id: string | null;
  current_reason: string | null;
  created_at: string;
  updated_at: string;
};
const fields = {
  title: z.string().max(300),
  content: z.unknown(),
  reviewerId: uuid.nullable(),
  referenceIds: z.array(uuid).max(100),
  parentId: uuid.nullable(),
  templateId: uuid.nullable(),
};
const createSchema = z
  .object({
    title: fields.title.default(''),
    content: fields.content.optional(),
    reviewerId: fields.reviewerId.default(null),
    referenceIds: fields.referenceIds.default([]),
    parentId: fields.parentId.default(null),
    templateId: fields.templateId.default(null),
  })
  .strict();
const patchSchema = z
  .object({
    version,
    title: fields.title.optional(),
    content: fields.content.optional(),
    reviewerId: fields.reviewerId.optional(),
    referenceIds: fields.referenceIds.optional(),
    parentId: fields.parentId.optional(),
  })
  .strict();
@Injectable()
export class Documents implements OnModuleDestroy {
  readonly db = database('document');
  constructor(readonly identity: IdentityGateway) {}
  async onModuleDestroy() {
    await this.db.end();
  }
  async actor(req: Request, spaceId: string) {
    parse(uuid, spaceId);
    return this.identity.principal(req, spaceId);
  }
  async audit(db: Sql, actor: Actor, action: string, id: string) {
    await write(
      db,
      'INSERT INTO audit_events (id,company_id,actor_id,action,entity_id) VALUES (?,?,?,?,?)',
      [randomUUID(), actor.space.companyId, actor.user.id, action, id],
    );
  }
  async notify(
    db: Sql,
    doc: Doc,
    actorId: string,
    kind: 'review-request' | 'approve' | 'reject' | 'comment',
  ) {
    const refs = await rows<{ user_id: string }>(
      db,
      'SELECT user_id FROM document_references WHERE document_id=?',
      [doc.id],
    );
    const recipients =
      kind === 'review-request'
        ? [doc.reviewer_id]
        : [doc.author_id, doc.reviewer_id, ...refs.map((r) => r.user_id)];
    for (const recipient of new Set(recipients)) {
      if (!recipient || recipient === actorId) continue;
      await write(
        db,
        'INSERT INTO notifications (id,recipient_id,company_id,space_id,document_id,kind) VALUES (?,?,?,?,?,?)',
        [randomUUID(), recipient, doc.company_id, doc.space_id, doc.id, kind],
      );
    }
  }
  async related(db: Sql, actor: Actor, doc: Doc) {
    if (!canUseDocuments(actor.space)) return false;
    return (
      doc.author_id === actor.user.id ||
      doc.reviewer_id === actor.user.id ||
      (
        await rows(
          db,
          'SELECT user_id FROM document_references WHERE document_id=? AND user_id=?',
          [doc.id, actor.user.id],
        )
      ).length > 0
    );
  }
  async get(db: Sql, actor: Actor, id: string, lock = false) {
    parse(uuid, id);
    const [doc] = await rows<Doc>(
      db,
      'SELECT * FROM documents WHERE id=? AND company_id=? AND space_id=?' +
        (lock ? ' FOR UPDATE' : ''),
      [id, actor.space.companyId, actor.space.id],
    );
    if (!doc || !(await this.related(db, actor, doc)))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    return doc;
  }
  async output(db: Sql, doc: Doc) {
    const references = await rows<{ user_id: string }>(
      db,
      'SELECT user_id FROM document_references WHERE document_id=?',
      [doc.id],
    );
    return {
      id: doc.id,
      companyId: doc.company_id,
      spaceId: doc.space_id,
      authorId: doc.author_id,
      reviewerId: doc.reviewer_id,
      parentId: doc.parent_id,
      title: doc.title,
      content: doc.content_json,
      body: doc.body,
      status: doc.status,
      version: doc.version,
      templateId: doc.template_id,
      currentReason: doc.current_reason,
      referenceIds: references.map((r) => r.user_id),
      createdAt: doc.created_at,
      updatedAt: doc.updated_at,
    };
  }
  async read(req: Request, spaceId: string, id: string) {
    const actor = await this.actor(req, spaceId);
    return this.output(this.db, await this.get(this.db, actor, id));
  }
  async list(req: Request, spaceId: string) {
    const actor = await this.actor(req, spaceId);
    if (!canUseDocuments(actor.space))
      fail(
        403,
        'WORK_ROLE_REQUIRED',
        '관리자 계정은 문서 본문에 접근할 수 없습니다.',
      );
    const q = parse(pageQuery, req.query);
    const docs = await rows<Doc>(
      this.db,
      'SELECT d.* FROM documents d WHERE company_id=? AND space_id=? AND d.id>? AND LOCATE(?,d.title)>0 AND (author_id=? OR reviewer_id=? OR EXISTS(SELECT 1 FROM document_references r WHERE r.document_id=d.id AND r.user_id=?)) ORDER BY d.id LIMIT ?',
      [
        actor.space.companyId,
        spaceId,
        cursor(q.cursor),
        q.q,
        actor.user.id,
        actor.user.id,
        actor.user.id,
        q.limit + 1,
      ],
    );
    return page(
      await Promise.all(docs.map((d) => this.output(this.db, d))),
      q.limit,
    );
  }
  async members(
    req: Request,
    actor: Actor,
    reviewerId: string | null,
    referenceIds: string[],
  ) {
    if (reviewerId) {
      const member = await this.identity.member(
        req,
        actor.space.companyId,
        actor.space.id,
        reviewerId,
      );
      if (member.role !== 'leader' || member.id === actor.user.id)
        fail(
          400,
          'REVIEWER_REQUIRED',
          '작성자와 다른 팀장 1명을 지정해 주세요.',
        );
    }
    // Bound cross-service concurrency instead of up to 100 serial requests.
    const unique = [...new Set(referenceIds)].filter((id) => id !== reviewerId);
    for (let offset = 0; offset < unique.length; offset += 8) {
      await Promise.all(
        unique
          .slice(offset, offset + 8)
          .map((id) =>
            this.identity.member(
              req,
              actor.space.companyId,
              actor.space.id,
              id,
            ),
          ),
      );
    }
  }
  async references(db: Sql, id: string, refs: string[]) {
    await write(db, 'DELETE FROM document_references WHERE document_id=?', [
      id,
    ]);
    for (const userId of new Set(refs))
      await write(
        db,
        'INSERT INTO document_references (document_id,user_id) VALUES (?,?)',
        [id, userId],
      );
  }
  async create(req: Request, spaceId: string, input: unknown) {
    const actor = await this.actor(req, spaceId);
    if (!canUseDocuments(actor.space))
      fail(
        403,
        'WORK_ROLE_REQUIRED',
        '관리자 계정은 문서를 작성할 수 없습니다.',
      );
    const b = parse(createSchema, input);
    await this.members(req, actor, b.reviewerId, b.referenceIds);
    return transaction(this.db, async (db) => {
      let initial = b.content;
      if (b.templateId) {
        const [template] = await rows<{ content_json: Content }>(
          db,
          'SELECT content_json FROM templates WHERE id=? AND (company_id=? OR company_id IS NULL)',
          [b.templateId, actor.space.companyId],
        );
        if (!template)
          fail(404, 'TEMPLATE_NOT_FOUND', '템플릿을 찾을 수 없습니다.');
        if (initial === undefined) initial = template.content_json;
      }
      if (b.parentId) await this.get(db, actor, b.parentId);
      const body = content(
        initial ?? {
          schemaVersion: 1,
          blocks: [{ type: 'paragraph', content: '' }],
        },
      );
      const id = randomUUID();
      await write(
        db,
        'INSERT INTO documents (id,company_id,space_id,author_id,reviewer_id,parent_id,title,content_json,body,template_id) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [
          id,
          actor.space.companyId,
          spaceId,
          actor.user.id,
          b.reviewerId,
          b.parentId,
          b.title,
          JSON.stringify(body),
          plainText(body),
          b.templateId,
        ],
      );
      await this.references(db, id, b.referenceIds);
      await this.audit(db, actor, 'document.create', id);
      return this.output(db, await this.get(db, actor, id));
    });
  }
  checkVersion(doc: Doc, expected: number) {
    if (doc.version !== expected)
      fail(
        409,
        'VERSION_CONFLICT',
        '다른 변경이 먼저 저장됐습니다. 최신 문서를 불러온 뒤 다시 시도해 주세요.',
      );
  }
  async patch(req: Request, spaceId: string, id: string, input: unknown) {
    const actor = await this.actor(req, spaceId);
    const b = parse(patchSchema, input);
    // Resolve external membership checks before reserving a transaction/row lock.
    // The same version is checked again under the lock before writing.
    const snapshot = await this.get(this.db, actor, id);
    this.checkVersion(snapshot, b.version);
    if (snapshot.author_id !== actor.user.id)
      fail(403, 'AUTHOR_REQUIRED', '작성자만 편집할 수 있습니다.');
    if (!['draft', 'rejected'].includes(snapshot.status))
      fail(
        409,
        'DOCUMENT_LOCKED',
        '검토 중이거나 확정된 문서는 편집할 수 없습니다.',
      );
    const refs =
      b.referenceIds ??
      (
        await rows<{ user_id: string }>(
          this.db,
          'SELECT user_id FROM document_references WHERE document_id=?',
          [id],
        )
      ).map((r) => r.user_id);
    const reviewer =
      b.reviewerId === undefined ? snapshot.reviewer_id : b.reviewerId;
    await this.members(req, actor, reviewer, refs);
    return transaction(this.db, async (db) => {
      const doc = await this.get(db, actor, id, true);
      this.checkVersion(doc, b.version);
      if (doc.author_id !== actor.user.id)
        fail(403, 'AUTHOR_REQUIRED', '작성자만 편집할 수 있습니다.');
      if (!['draft', 'rejected'].includes(doc.status))
        fail(
          409,
          'DOCUMENT_LOCKED',
          '검토 중이거나 확정된 문서는 편집할 수 없습니다.',
        );
      let parent = b.parentId === undefined ? doc.parent_id : b.parentId;
      if (parent !== doc.parent_id && parent) {
        let node: string | null = parent;
        let depth = 0;
        while (node) {
          if (node === id || ++depth > 64)
            fail(409, 'DOCUMENT_CYCLE', '문서를 자기 하위에 넣을 수 없습니다.');
          node = (await this.get(db, actor, node, true)).parent_id;
        }
      }
      const body =
        b.content === undefined ? doc.content_json : content(b.content);
      await write(
        db,
        'UPDATE documents SET title=?,content_json=?,body=?,reviewer_id=?,parent_id=?,version=version+1 WHERE id=? AND version=?',
        [
          b.title ?? doc.title,
          JSON.stringify(body),
          plainText(body),
          reviewer,
          parent,
          id,
          b.version,
        ],
      );
      if (b.referenceIds) await this.references(db, id, b.referenceIds);
      await this.audit(db, actor, 'document.update', id);
      return this.output(db, await this.get(db, actor, id));
    });
  }
  async remove(req: Request, spaceId: string, id: string, input: unknown) {
    const actor = await this.actor(req, spaceId),
      b = parse(z.object({ version }).strict(), input);
    return transaction(this.db, async (db) => {
      const doc = await this.get(db, actor, id, true);
      this.checkVersion(doc, b.version);
      if (doc.author_id !== actor.user.id)
        fail(403, 'AUTHOR_REQUIRED', '작성자만 삭제할 수 있습니다.');
      if (doc.status !== 'draft')
        fail(409, 'DRAFT_REQUIRED', '초안만 삭제할 수 있습니다.');
      await write(db, 'DELETE FROM documents WHERE id=?', [id]);
      await this.audit(db, actor, 'document.delete', id);
      return { ok: true };
    });
  }
  async transition(
    req: Request,
    spaceId: string,
    id: string,
    action: 'review-request' | 'approve' | 'reject',
    input: unknown,
  ) {
    const actor = await this.actor(req, spaceId),
      b = parse(
        z
          .object({
            version,
            reason: z.string().trim().min(1).max(4000).optional(),
          })
          .strict(),
        input,
      );
    return transaction(this.db, async (db) => {
      const doc = await this.get(db, actor, id, true);
      this.checkVersion(doc, b.version);
      let next: string;
      if (action === 'review-request') {
        if (doc.author_id !== actor.user.id)
          fail(403, 'AUTHOR_REQUIRED', '작성자만 검토를 요청할 수 있습니다.');
        if (!['draft', 'rejected'].includes(doc.status))
          fail(409, 'INVALID_TRANSITION', '검토 요청 가능한 상태가 아닙니다.');
        if (!doc.title.trim() || !doc.body.trim() || !doc.reviewer_id)
          fail(400, 'REQUIRED_FIELDS', '제목·본문·리뷰어를 입력해 주세요.');
        await this.members(req, actor, doc.reviewer_id, []);
        next = 'review';
      } else {
        if (doc.reviewer_id !== actor.user.id || actor.space.role !== 'leader')
          fail(
            403,
            'REVIEWER_REQUIRED',
            '현재 지정된 팀장 리뷰어만 검토할 수 있습니다.',
          );
        if (doc.status !== 'review')
          fail(
            409,
            'INVALID_TRANSITION',
            '검토 중인 문서만 처리할 수 있습니다.',
          );
        if (action === 'reject' && !b.reason)
          fail(400, 'REASON_REQUIRED', '반려 사유를 입력해 주세요.');
        next = action === 'approve' ? 'approved' : 'rejected';
      }
      const reason = action === 'reject' ? b.reason! : null;
      await write(
        db,
        'UPDATE documents SET status=?,current_reason=?,version=version+1 WHERE id=? AND version=?',
        [next, reason, id, b.version],
      );
      await write(
        db,
        'INSERT INTO review_events (id,document_id,actor_id,from_status,to_status,reason) VALUES (?,?,?,?,?,?)',
        [randomUUID(), id, actor.user.id, doc.status, next, reason],
      );
      if (reason) {
        await write(
          db,
          'INSERT INTO comments (id,document_id,author_id,parent_id,body) VALUES (?,?,?,NULL,?)',
          [randomUUID(), id, actor.user.id, '반려 사유: ' + reason],
        );
      }
      await this.notify(db, doc, actor.user.id, action);
      await this.audit(db, actor, 'document.' + action, id);
      return this.output(db, await this.get(db, actor, id));
    });
  }
  async comments(req: Request, spaceId: string, id: string) {
    const actor = await this.actor(req, spaceId);
    await this.get(this.db, actor, id);
    return {
      items: await rows(
        this.db,
        'SELECT id,author_id AS authorId,parent_id AS parentId,body,created_at AS createdAt FROM comments WHERE document_id=? ORDER BY created_at,id',
        [id],
      ),
    };
  }
  async comment(req: Request, spaceId: string, id: string, input: unknown) {
    const actor = await this.actor(req, spaceId),
      b = parse(
        z
          .object({
            body: z.string().trim().min(1).max(8000),
            parentId: uuid.nullable().default(null),
          })
          .strict(),
        input,
      );
    return transaction(this.db, async (db) => {
      const doc = await this.get(db, actor, id, true);
      if (doc.author_id === actor.user.id && !b.parentId)
        fail(
          403,
          'REPLY_ONLY',
          '작성자는 기존 코멘트에 답글을 달 수 있습니다.',
        );
      if (b.parentId) {
        if (doc.author_id !== actor.user.id)
          fail(
            403,
            'AUTHOR_REPLY_REQUIRED',
            '답글은 문서 작성자만 남길 수 있습니다.',
          );
        const [parent] = await rows<{ id: string; parent_id: string | null }>(
          db,
          'SELECT id,parent_id FROM comments WHERE id=? AND document_id=?',
          [b.parentId, id],
        );
        if (!parent)
          fail(404, 'COMMENT_NOT_FOUND', '답글 대상을 찾을 수 없습니다.');
        if (parent.parent_id)
          fail(
            400,
            'ROOT_COMMENT_REQUIRED',
            '원댓글에만 답글을 남길 수 있습니다.',
          );
        // get(..., true)의 문서 잠금 안에서 검사·삽입해 동시 요청도 직렬화한다.
        const existing = await rows(
          db,
          'SELECT id FROM comments WHERE document_id=? AND parent_id=?',
          [id, b.parentId],
        );
        if (existing.length)
          fail(
            409,
            'REPLY_EXISTS',
            '이 댓글에는 이미 작성자의 답글이 있습니다.',
          );
      } else if (doc.reviewer_id !== actor.user.id) {
        const refs = await rows(
          db,
          'SELECT user_id FROM document_references WHERE document_id=? AND user_id=?',
          [id, actor.user.id],
        );
        if (!refs.length)
          fail(
            403,
            'COMMENT_ROLE_REQUIRED',
            '리뷰어와 참조자만 댓글을 남길 수 있습니다.',
          );
      }
      const commentId = randomUUID();
      await write(
        db,
        'INSERT INTO comments (id,document_id,author_id,parent_id,body) VALUES (?,?,?,?,?)',
        [commentId, id, actor.user.id, b.parentId, b.body],
      );
      await this.notify(db, doc, actor.user.id, 'comment');
      await this.audit(db, actor, 'document.comment', id);
      return { id: commentId, authorId: actor.user.id, ...b };
    });
  }
  async history(req: Request, spaceId: string, id: string) {
    const actor = await this.actor(req, spaceId);
    await this.get(this.db, actor, id);
    return {
      items: await rows(
        this.db,
        'SELECT id,actor_id AS actorId,from_status AS fromStatus,to_status AS toStatus,reason,created_at AS createdAt FROM review_events WHERE document_id=? ORDER BY created_at,id',
        [id],
      ),
    };
  }
}
