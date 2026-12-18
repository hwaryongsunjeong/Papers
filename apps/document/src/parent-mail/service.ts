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
  learningReportDataSchema,
  lmsReferenceSchema,
  parentMailSchema,
  parentMailPreviewSchema,
  parentMailsResponseSchema,
  parentMailHistoryResponseSchema,
  parentMailRequestedEventSchema,
  parentMailCancelledEventSchema,
  documentRecordIdSchema,
  type IdentityUser,
  type CreateParentMail,
  type CancelParentMail,
  type ParentMailsQuery,
  type DocumentFeedQuery,
} from '@papers/schemas';
import { IdentityV2 } from '../v2/identity.js';
import { DocumentsV2 } from '../v2/documents.js';
import { requireLearningAccess } from '../dashboard/query.js';
import { isoTime, sqlTime } from '../dashboard/period.js';

type DocumentRow = {
  id: string;
  dept_key: string;
  kind: string;
  status: string;
  version: number;
  title: string;
  report_data: unknown;
  deleted_at: string | null;
};
type MailRow = {
  id: string;
  document_id: string;
  source_version: number;
  learner_user_id: string;
  requested_by: string;
  requested_by_name: string;
  request_hash: string;
  recipient_email: string;
  status: string;
  scheduled_at: string | null;
  version: number;
  error_code: string | null;
  sent_at: string | null;
  delivery_status: string | null;
  delivery_updated_at: string | null;
  delivery_detail: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
};
const json = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
export const canCancelParentMail = (
  user: Pick<IdentityUser, 'id' | 'role' | 'department_key' | 'is_active'>,
  row: Pick<MailRow, 'requested_by' | 'status'>,
) =>
  user.is_active &&
  user.department_key === 'service' &&
  (user.role === 'LEAD' ||
    (user.role === 'STAFF' && user.id === row.requested_by)) &&
  ['queued', 'scheduled'].includes(row.status);
export function maskParentEmail(value: string) {
  const at = value.lastIndexOf('@');
  return value.slice(0, 1) + '***' + value.slice(at);
}
const view = (row: MailRow, user: IdentityUser) =>
  parentMailSchema.parse({
    id: row.id,
    document_id: row.document_id,
    source_version: row.source_version,
    learner_user_id: row.learner_user_id,
    requested_by: { id: row.requested_by, name: row.requested_by_name },
    recipient_email_masked: maskParentEmail(row.recipient_email),
    scheduled_at: row.scheduled_at ? isoTime(row.scheduled_at) : null,
    version: row.version,
    can_cancel: canCancelParentMail(user, row),
    status: row.status,
    created_at: isoTime(row.created_at),
    updated_at: isoTime(row.updated_at),
    ...(row.status === 'sent'
      ? {
          sent_at: isoTime(row.sent_at!),
          ...(row.delivery_status
            ? {
                delivery: {
                  status: row.delivery_status,
                  detail: row.delivery_detail,
                  occurred_at: isoTime(row.delivery_updated_at!),
                },
              }
            : {}),
        }
      : {}),
    ...(row.status === 'cancelled'
      ? { cancelled_at: isoTime(row.cancelled_at!) }
      : {}),
    ...(['failed', 'blocked'].includes(row.status)
      ? { error_code: row.error_code }
      : {}),
  });
export function parentMailCursor(
  value: string | undefined,
  scope: string,
  filter: string,
) {
  if (!value) return null;
  try {
    return z
      .strictObject({
        scope: z.literal(scope),
        filter: z.literal(filter),
        date: z.iso.datetime(),
        id: z.uuid(),
      })
      .parse(JSON.parse(Buffer.from(value, 'base64url').toString()));
  } catch {
    fail(400, 'INVALID_CURSOR', '목록 위치가 올바르지 않습니다.');
  }
}
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
@Injectable()
export class ParentMail {
  constructor(
    private readonly identity: IdentityV2,
    private readonly documents: DocumentsV2,
  ) {}
  private async actor(req: Request) {
    const user = await this.identity.session(req);
    requireLearningAccess(user);
    return user;
  }
  private async document(
    db: Sql,
    id: string,
    lock = false,
    allowDeleted = false,
  ) {
    const [doc] = await rows<DocumentRow>(
      db,
      `SELECT id,dept_key,kind,status,version,title,report_data,deleted_at FROM document WHERE id=? ${lock ? 'FOR UPDATE' : ''}`,
      [id],
    );
    if (!doc || doc.dept_key !== 'service' || (!allowDeleted && doc.deleted_at))
      fail(404, 'DOCUMENT_NOT_FOUND', '문서를 찾을 수 없습니다.');
    return doc;
  }
  private report(doc: DocumentRow) {
    if (doc.kind !== 'lms_parent' || doc.status !== 'confirmed')
      fail(
        422,
        'PARENT_REPORT_REQUIRED',
        '확정된 학부모용 보고서만 발송할 수 있습니다.',
      );
    const parsed = learningReportDataSchema.safeParse(json(doc.report_data));
    if (!parsed.success || parsed.data.kind !== 'lms_parent')
      fail(503, 'REPORT_DATA_UNAVAILABLE', '보고서 정보를 확인할 수 없습니다.');
    return parsed.data;
  }
  private async recipient(db: Sql, userId: string, lock = false) {
    const [ref] = await rows<{
      entity_id: string;
      revision: number;
      payload: unknown;
    }>(
      db,
      `SELECT entity_id,revision,payload FROM document_lms_reference WHERE entity_kind='learner' AND entity_id=? ${lock ? 'FOR UPDATE' : ''}`,
      [userId],
    );
    if (!ref)
      fail(
        503,
        'CONSENT_UNAVAILABLE',
        '보호자 동의 정보를 확인할 수 없습니다.',
      );
    const parsed = lmsReferenceSchema.safeParse({
      entity_id: ref.entity_id,
      revision: ref.revision,
      data: json(ref.payload),
    });
    if (!parsed.success || parsed.data.data.kind !== 'learner')
      fail(
        503,
        'CONSENT_UNAVAILABLE',
        '보호자 동의 정보를 확인할 수 없습니다.',
      );
    return { revision: ref.revision, learner: parsed.data.data };
  }
  async preview(req: Request, id: string) {
    await this.actor(req);
    return transaction(this.documents.db, async (db) => {
      const doc = await this.document(db, id);
      const report = this.report(doc);
      const { revision, learner } = await this.recipient(
        db,
        report.data.learner.user_id,
      );
      return parentMailPreviewSchema.parse({
        document_id: id,
        source_version: doc.version,
        title: doc.title,
        learner: { user_id: learner.user_id, name: learner.name },
        guardian_email: learner.guardian_email,
        reference_revision: revision,
        consent: learner.consent,
        requests_enabled:
          process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED === 'true',
      });
    });
  }
  async create(req: Request, id: string, input: CreateParentMail) {
    const actor = await this.actor(req);
    if (process.env.DOCUMENT_PARENT_MAIL_REQUESTS_ENABLED !== 'true')
      fail(
        503,
        'PARENT_MAIL_NOT_ENABLED',
        '학부모 메일 발송을 준비하고 있습니다.',
      );
    const hash = digest(
      JSON.stringify([
        id,
        input.expected_version,
        input.expected_recipient_revision,
        input.scheduled_at ?? null,
      ]),
    );
    return transaction(this.documents.db, async (db) => {
      // All create/cancel/scheduler transitions must lock document before mail.
      const doc = await this.document(db, id, true);
      const [existing] = await rows<MailRow>(
        db,
        'SELECT * FROM document_parent_mail WHERE requested_by=? AND request_id=? FOR UPDATE',
        [actor.id, input.request_id],
      );
      if (existing) {
        if (existing.request_hash !== hash)
          fail(
            409,
            'IDEMPOTENCY_CONFLICT',
            '같은 요청 ID로 다른 발송을 요청할 수 없습니다.',
          );
        return view(existing, actor);
      }
      if (doc.version !== input.expected_version)
        fail(
          409,
          'VERSION_CONFLICT',
          '문서가 변경되었습니다. 다시 확인해 주세요.',
        );
      const report = this.report(doc);
      const { revision, learner } = await this.recipient(
        db,
        report.data.learner.user_id,
        true,
      );
      if (revision !== input.expected_recipient_revision)
        fail(409, 'RECIPIENT_CHANGED', '보호자 정보를 다시 확인해 주세요.');
      if (!learner.consent.granted)
        fail(409, 'CONSENT_DENIED', '동의가 없어 보낼 수 없어요.');
      const [clock] = await rows<{ now: string }>(
        db,
        'SELECT UTC_TIMESTAMP(3) AS now',
      );
      if (input.scheduled_at) {
        const ahead =
          Date.parse(input.scheduled_at) - Date.parse(isoTime(clock.now));
        // DEFAULT: future reservations up to 30 days; UTC storage, UI selects local time.
        if (ahead <= 0 || ahead > 30 * 86400000)
          fail(
            422,
            'INVALID_SCHEDULE',
            '예약 시각은 현재 이후 30일 이내여야 합니다.',
          );
      }
      const [duplicate] = await rows<{ id: string }>(
        db,
        "SELECT id FROM document_parent_mail WHERE document_id=? AND source_version=? AND (status IN ('queued','scheduled','processing','sent') OR error_code='DELIVERY_UNKNOWN') LIMIT 1 FOR UPDATE",
        [id, doc.version],
      );
      if (duplicate)
        fail(
          409,
          'MAIL_ALREADY_REQUESTED',
          '이미 발송 중이거나 발송된 문서입니다. 기존 발송 상태를 확인해 주세요.',
        );
      const mailId = randomUUID(),
        status = input.scheduled_at ? 'scheduled' : 'queued';
      await write(
        db,
        `INSERT INTO document_parent_mail(id,document_id,source_version,learner_user_id,requested_by,requested_by_name,request_id,request_hash,recipient_email,recipient_revision,consent_version,consent_updated_at,snapshot,status,scheduled_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE request_id=request_id`,
        [
          mailId,
          id,
          doc.version,
          learner.user_id,
          actor.id,
          actor.name,
          input.request_id,
          hash,
          learner.guardian_email,
          revision,
          learner.consent.version,
          sqlTime(learner.consent.updated_at),
          JSON.stringify({
            version: 1,
            document_id: id,
            source_version: doc.version,
            title: doc.title,
            report_data: report,
          }),
          status,
          input.scheduled_at ? sqlTime(input.scheduled_at) : null,
        ],
      );
      const [mail] = await rows<MailRow>(
        db,
        'SELECT * FROM document_parent_mail WHERE requested_by=? AND request_id=? FOR UPDATE',
        [actor.id, input.request_id],
      );
      if (mail.request_hash !== hash)
        fail(
          409,
          'IDEMPOTENCY_CONFLICT',
          '같은 요청 ID로 다른 발송을 요청할 수 없습니다.',
        );
      if (mail.id === mailId) {
        await write(
          db,
          'INSERT INTO document_parent_mail_history(mail_id,version,action,status,actor_user_id,actor_name) VALUES(?,1,?,?,?,?)',
          [
            mailId,
            input.scheduled_at ? 'scheduled' : 'requested',
            status,
            actor.id,
            actor.name,
          ],
        );
        const event = parentMailRequestedEventSchema.parse({
          event_id: mailId,
          type: 'document.parent_mail.requested',
          version: 1,
          producer: 'document',
          occurred_at: isoTime(mail.created_at),
          payload: {
            mail_id: mailId,
            document_id: id,
            source_version: doc.version,
            not_before: input.scheduled_at ?? isoTime(mail.created_at),
          },
        });
        await write(
          db,
          'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
          [event.event_id, event.type, mailId, JSON.stringify(event.payload)],
        );
      }
      return view(mail, actor);
    });
  }
  private async job(db: Sql, id: string, lock = false) {
    const [row] = await rows<MailRow>(
      db,
      `SELECT * FROM document_parent_mail WHERE id=? ${lock ? 'FOR UPDATE' : ''}`,
      [id],
    );
    if (!row)
      fail(404, 'PARENT_MAIL_NOT_FOUND', '발송 요청을 찾을 수 없습니다.');
    return row;
  }
  async get(req: Request, id: string) {
    const actor = await this.actor(req),
      row = await this.job(this.documents.db, id);
    await this.document(this.documents.db, row.document_id, false, true);
    return view(row, actor);
  }
  async list(req: Request, id: string, query: ParentMailsQuery) {
    const actor = await this.actor(req);
    await this.document(this.documents.db, id, false, true);
    const cursor = parentMailCursor(query.cursor, id, query.status ?? 'all');
    const found = await rows<MailRow>(
      this.documents.db,
      `SELECT * FROM document_parent_mail WHERE document_id=? ${query.status ? 'AND status=?' : ''} ${cursor ? 'AND (created_at<? OR (created_at=? AND id<?))' : ''} ORDER BY created_at DESC,id DESC LIMIT ?`,
      [
        id,
        ...(query.status ? [query.status] : []),
        ...(cursor
          ? [sqlTime(cursor.date), sqlTime(cursor.date), cursor.id]
          : []),
        query.limit + 1,
      ],
    );
    const page = found.slice(0, query.limit),
      last = page.at(-1);
    return parentMailsResponseSchema.parse({
      items: page.map((row) => view(row, actor)),
      next_cursor:
        found.length > query.limit && last
          ? encode({
              scope: id,
              filter: query.status ?? 'all',
              date: isoTime(last.created_at),
              id: last.id,
            })
          : null,
    });
  }
  async cancel(req: Request, id: string, input: CancelParentMail) {
    const actor = await this.actor(req);
    const initial = await this.job(this.documents.db, id);
    return transaction(this.documents.db, async (db) => {
      await this.document(db, initial.document_id, true, true);
      const row = await this.job(db, id, true);
      if (actor.role !== 'LEAD' && actor.id !== row.requested_by)
        fail(
          403,
          'FORBIDDEN',
          '요청자 또는 서비스팀 팀장만 취소할 수 있습니다.',
        );
      // A repeated successful cancellation is safe even if the response was lost.
      if (row.status === 'cancelled') return view(row, actor);
      if (row.version !== input.expected_version)
        fail(
          409,
          'VERSION_CONFLICT',
          '발송 상태가 변경되었습니다. 다시 확인해 주세요.',
        );
      if (!canCancelParentMail(actor, row))
        fail(
          409,
          'MAIL_NOT_CANCELLABLE',
          '발송이 시작되었거나 종료되어 취소할 수 없습니다.',
        );
      await write(
        db,
        "UPDATE document_parent_mail SET status='cancelled',cancelled_at=UTC_TIMESTAMP(3),version=version+1 WHERE id=? AND version=?",
        [id, row.version],
      );
      const [saved] = await rows<MailRow>(
        db,
        'SELECT * FROM document_parent_mail WHERE id=?',
        [id],
      );
      await write(
        db,
        "INSERT INTO document_parent_mail_history(mail_id,version,action,status,actor_user_id,actor_name) VALUES(?,?,'cancelled','cancelled',?,?)",
        [id, saved.version, actor.id, actor.name],
      );
      const event = parentMailCancelledEventSchema.parse({
        event_id: randomUUID(),
        type: 'document.parent_mail.cancelled',
        version: 1,
        producer: 'document',
        occurred_at: isoTime(saved.cancelled_at!),
        payload: {
          mail_id: id,
          document_id: saved.document_id,
          version: saved.version,
        },
      });
      await write(
        db,
        'INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES(?,?,?,?)',
        [event.event_id, event.type, id, JSON.stringify(event.payload)],
      );
      return view(saved, actor);
    });
  }
  async history(req: Request, id: string, query: DocumentFeedQuery) {
    await this.actor(req);
    const mail = await this.job(this.documents.db, id);
    await this.document(this.documents.db, mail.document_id, false, true);
    let cursor: string | undefined;
    if (query.cursor) {
      try {
        cursor = z
          .strictObject({ mail: z.literal(id), id: documentRecordIdSchema })
          .parse(
            JSON.parse(Buffer.from(query.cursor, 'base64url').toString()),
          ).id;
      } catch {
        fail(400, 'INVALID_CURSOR', '이력 위치가 올바르지 않습니다.');
      }
    }
    const found = await rows<{
      id: string;
      version: number;
      action: string;
      status: string;
      actor_user_id: string | null;
      actor_name: string | null;
      error_code: string | null;
      created_at: string;
    }>(
      this.documents.db,
      `SELECT * FROM document_parent_mail_history WHERE mail_id=? ${cursor ? 'AND id<?' : ''} ORDER BY id DESC LIMIT ?`,
      [id, ...(cursor ? [cursor] : []), query.limit + 1],
    );
    const page = found.slice(0, query.limit),
      last = page.at(-1);
    return parentMailHistoryResponseSchema.parse({
      items: page.map((row) => ({
        id: String(row.id),
        version: row.version,
        action: row.action,
        status: row.status,
        actor: row.actor_user_id
          ? { id: row.actor_user_id, name: row.actor_name }
          : null,
        error_code: row.error_code,
        created_at: isoTime(row.created_at),
      })),
      next_cursor:
        found.length > query.limit && last
          ? encode({ mail: id, id: String(last.id) })
          : null,
    });
  }
}
