import { randomUUID } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import {
  parse,
  uuid,
  version,
  rows,
  write,
  transaction,
  fail,
  pageQuery,
  page,
  cursor,
} from '@papers/server';
import { Documents } from './documents.js';
import { IdentityGateway, canUseDocuments } from './identity.js';
export const eventInput = z
  .object({
    title: z.string().trim().min(1).max(300),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    kind: z.enum(['report', 'review', 'team']),
    documentId: uuid.nullable().default(null),
  })
  .strict()
  .refine(
    (v) => Date.parse(v.endsAt) >= Date.parse(v.startsAt),
    '종료 시각은 시작 이후여야 합니다.',
  );
type EventRow = {
  id: string;
  company_id: string;
  space_id: string;
  author_id: string;
  title: string;
  starts_at: Date;
  ends_at: Date;
  kind: string;
  document_id: string | null;
  version: number;
};
const output = (e: EventRow) => ({
  id: e.id,
  spaceId: e.space_id,
  authorId: e.author_id,
  title: e.title,
  startsAt: e.starts_at,
  endsAt: e.ends_at,
  kind: e.kind,
  documentId: e.document_id,
  version: e.version,
});
@Controller('v1')
export class ActivityController {
  constructor(
    private readonly docs: Documents,
    private readonly identity: IdentityGateway,
  ) {}
  @Get('spaces/:spaceId/events') async events(
    @Req() req: Request,
    @Param('spaceId') spaceId: string,
  ) {
    const actor = await this.docs.actor(req, spaceId);
    const q = parse(pageQuery, req.query);
    const events = await rows<EventRow>(
      this.docs.db,
      `SELECT e.* FROM calendar_events e WHERE e.space_id=? AND e.company_id=? AND e.deleted_at IS NULL AND e.id>? AND (e.document_id IS NULL OR (?<>'admin' AND EXISTS(SELECT 1 FROM documents d WHERE d.id=e.document_id AND (d.author_id=? OR d.reviewer_id=? OR EXISTS(SELECT 1 FROM document_references r WHERE r.document_id=d.id AND r.user_id=?))))) ORDER BY e.id LIMIT ?`,
      [
        spaceId,
        actor.space.companyId,
        cursor(q.cursor),
        actor.space.role,
        actor.user.id,
        actor.user.id,
        actor.user.id,
        q.limit + 1,
      ],
    );
    return page(events.map(output), q.limit);
  }
  @Post('spaces/:spaceId/events') async create(
    @Req() req: Request,
    @Param('spaceId') spaceId: string,
    @Body() input: unknown,
  ) {
    const actor = await this.docs.actor(req, spaceId);
    const b = parse(eventInput, input);
    if (b.documentId) await this.docs.get(this.docs.db, actor, b.documentId);
    const id = randomUUID();
    await write(
      this.docs.db,
      'INSERT INTO calendar_events (id,company_id,space_id,author_id,title,starts_at,ends_at,kind,document_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [
        id,
        actor.space.companyId,
        spaceId,
        actor.user.id,
        b.title,
        new Date(b.startsAt),
        new Date(b.endsAt),
        b.kind,
        b.documentId,
      ],
    );
    return { id, spaceId, authorId: actor.user.id, ...b, version: 1 };
  }
  @Patch('spaces/:spaceId/events/:id') async patch(
    @Req() req: Request,
    @Param('spaceId') spaceId: string,
    @Param('id') id: string,
    @Body() input: unknown,
  ) {
    const actor = await this.docs.actor(req, spaceId);
    parse(uuid, id);
    const b = parse(z.object({ ...eventInput.shape, version }).strict(), input);
    if (Date.parse(b.endsAt) < Date.parse(b.startsAt))
      fail(400, 'INVALID_RANGE', '종료 시각은 시작 이후여야 합니다.');
    if (b.documentId) await this.docs.get(this.docs.db, actor, b.documentId);
    return transaction(this.docs.db, async (db) => {
      const [e] = await rows<EventRow>(
        db,
        'SELECT * FROM calendar_events WHERE id=? AND space_id=? AND deleted_at IS NULL FOR UPDATE',
        [id, spaceId],
      );
      if (!e) fail(404, 'EVENT_NOT_FOUND', '일정을 찾을 수 없습니다.');
      if (e.document_id) await this.docs.get(db, actor, e.document_id);
      if (
        e.author_id !== actor.user.id &&
        !actor.space.isAdministrator &&
        actor.space.role !== 'admin'
      )
        fail(
          403,
          'EVENT_OWNER_REQUIRED',
          '일정 작성자 또는 관리자만 변경할 수 있습니다.',
        );
      if (e.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '일정이 변경됐어요. 다시 불러와 주세요.');
      await write(
        db,
        'UPDATE calendar_events SET title=?,starts_at=?,ends_at=?,kind=?,document_id=?,version=version+1 WHERE id=?',
        [
          b.title,
          new Date(b.startsAt),
          new Date(b.endsAt),
          b.kind,
          b.documentId,
          id,
        ],
      );
      return {
        id,
        spaceId,
        authorId: e.author_id,
        ...b,
        version: b.version + 1,
      };
    });
  }
  @Delete('spaces/:spaceId/events/:id') async remove(
    @Req() req: Request,
    @Param('spaceId') spaceId: string,
    @Param('id') id: string,
    @Body() input: unknown,
  ) {
    const actor = await this.docs.actor(req, spaceId);
    parse(uuid, id);
    const b = parse(z.object({ version }).strict(), input);
    return transaction(this.docs.db, async (db) => {
      const [e] = await rows<EventRow>(
        db,
        'SELECT * FROM calendar_events WHERE id=? AND space_id=? AND deleted_at IS NULL FOR UPDATE',
        [id, spaceId],
      );
      if (!e) fail(404, 'EVENT_NOT_FOUND', '일정을 찾을 수 없습니다.');
      if (e.document_id) await this.docs.get(db, actor, e.document_id);
      if (
        e.author_id !== actor.user.id &&
        !actor.space.isAdministrator &&
        actor.space.role !== 'admin'
      )
        fail(
          403,
          'EVENT_OWNER_REQUIRED',
          '일정 작성자 또는 관리자만 삭제할 수 있습니다.',
        );
      if (e.version !== b.version)
        fail(409, 'VERSION_CONFLICT', '일정이 변경됐어요. 다시 불러와 주세요.');
      await write(
        db,
        'UPDATE calendar_events SET deleted_at=CURRENT_TIMESTAMP(3),version=version+1 WHERE id=?',
        [id],
      );
      return { ok: true };
    });
  }
  @Get('notifications') async notifications(@Req() req: Request) {
    const actor = await this.identity.session(req);
    const spaces = actor.spaces.filter(canUseDocuments);
    const q = parse(pageQuery, req.query);
    const after = cursor(q.cursor);
    const [anchor] = after
      ? await rows<{ id: string; created_at: Date }>(
          this.docs.db,
          'SELECT id,created_at FROM notifications WHERE id=? AND recipient_id=?',
          [after, actor.user.id],
        )
      : [];
    if (after && !anchor)
      fail(400, 'INVALID_CURSOR', '페이지 커서가 올바르지 않습니다.');
    if (!spaces.length) return { items: [], nextCursor: null };
    const items = await rows<{ id: string }>(
      this.docs.db,
      `SELECT n.id,n.space_id AS spaceId,n.document_id AS documentId,n.kind,n.created_at AS createdAt,n.read_at AS readAt,d.title FROM notifications n JOIN documents d ON d.id=n.document_id WHERE n.recipient_id=? AND n.space_id IN (${spaces.map(() => '?').join(',')}) ${anchor ? 'AND (n.created_at,n.id) < (?,?)' : ''} AND (d.author_id=? OR d.reviewer_id=? OR EXISTS(SELECT 1 FROM document_references r WHERE r.document_id=d.id AND r.user_id=?)) ORDER BY n.created_at DESC,n.id DESC LIMIT ?`,
      [
        actor.user.id,
        ...spaces.map((s) => s.id),
        ...(anchor ? [anchor.created_at, anchor.id] : []),
        actor.user.id,
        actor.user.id,
        actor.user.id,
        q.limit + 1,
      ],
    );
    return page(items, q.limit);
  }
  @Patch('notifications/:id/read') async markRead(
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    parse(uuid, id);
    const actor = await this.identity.session(req);
    const [n] = await rows<{ space_id: string; document_id: string }>(
      this.docs.db,
      'SELECT space_id,document_id FROM notifications WHERE id=? AND recipient_id=?',
      [id, actor.user.id],
    );
    if (!n) fail(404, 'NOTIFICATION_NOT_FOUND', '알림을 찾을 수 없습니다.');
    await this.docs.read(req, n.space_id, n.document_id);
    await write(
      this.docs.db,
      'UPDATE notifications SET read_at=COALESCE(read_at,CURRENT_TIMESTAMP(3)) WHERE id=? AND recipient_id=?',
      [id, actor.user.id],
    );
    return { ok: true };
  }
}
