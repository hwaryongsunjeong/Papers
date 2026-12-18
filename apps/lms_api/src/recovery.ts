import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { database, equal, fail, parse, rows } from '@papers/server';
import {
  referenceRecoveryPageSchema,
  referenceReplayPageSchema,
  referenceRecoveryQuerySchema,
  logRecoveryPageSchema,
  logRecoveryQuerySchema,
  recoveryKindSchema,
  lmsIdSchema,
} from '@papers/schemas';

function cursors<T extends [string, string]>(
  key: string,
  scope: unknown,
  schema: z.ZodType<T>,
) {
  const sign = (value: string) =>
    createHmac('sha256', key)
      .update(JSON.stringify(scope))
      .update('.')
      .update(value)
      .digest('base64url');
  return {
    encode(position: T) {
      const body = Buffer.from(JSON.stringify(position)).toString('base64url');
      return body + '.' + sign(body);
    },
    decode(value?: string) {
      if (!value) return undefined;
      const [body, signature, ...extra] = value.split('.');
      if (!body || !signature || extra.length || !equal(signature, sign(body)))
        fail(400, 'INVALID_CURSOR', '조회 조건과 커서를 확인해 주세요.');
      return parse(
        schema,
        JSON.parse(Buffer.from(body, 'base64url').toString()),
      );
    },
  };
}
function payload(value: unknown) {
  return typeof value === 'string' ? JSON.parse(value) : value;
}
function unavailable(): never {
  fail(503, 'RECOVERY_INCOMPLETE', '복구 원본을 확인할 수 없습니다.');
}
@Injectable()
export class Recovery implements OnModuleDestroy {
  private readonly db = database('lms');
  async onModuleDestroy() {
    await this.db.end();
  }
  async reference(input: unknown, key: string) {
    const { entity, limit, cursor, replay } = parse(
      referenceRecoveryQuerySchema,
      input,
    );
    const kinds = [...new Set(entity ?? recoveryKindSchema.options)].sort();
    const page = cursors(
      key,
      ['reference', kinds, replay],
      z.tuple([recoveryKindSchema, lmsIdSchema]),
    );
    const position = page.decode(cursor);
    // Page the state first. Only the matching revision may be replayed, including removals.
    const data = await rows<{
      entity_kind: string;
      entity_id: string;
      revision: number;
      payload: unknown;
      created_at: string;
      previous: unknown;
    }>(
      this.db,
      `
      SELECT s.*,o.payload,o.created_at,
      CASE WHEN s.removed_at IS NOT NULL AND ? THEN (
        SELECT prev.payload FROM lms_outbox prev
        WHERE prev.event_type='lms.reference.updated'
          AND prev.payload->>'$.entity_id'=s.entity_id
          AND prev.payload->>'$.data.kind'=s.entity_kind
          AND prev.payload->>'$.revision'=s.revision-1
      ) END AS previous FROM (
        SELECT entity_kind,entity_id,revision,removed_at FROM lms_reference_state
        WHERE entity_kind IN (${kinds.map(() => '?').join(',')})
        ${position ? 'AND (entity_kind,entity_id) > (?,?)' : ''}
        ORDER BY entity_kind,entity_id LIMIT ${limit + 1}
      ) s LEFT JOIN lms_outbox o ON o.event_type='lms.reference.updated'
        AND o.payload->>'$.entity_id'=s.entity_id
        AND COALESCE(o.payload->>'$.data.kind',o.payload->>'$.kind')=s.entity_kind
        AND o.payload->>'$.revision'=s.revision
      ORDER BY s.entity_kind,s.entity_id`,
      [replay, ...kinds, ...(position ?? [])],
    );
    const items = data.slice(0, limit).map((r) => payload(r.payload));
    const result = referenceRecoveryPageSchema.parse({
      items,
      next_cursor: null,
    });
    for (const [i, item] of result.items.entries()) {
      const kind = 'data' in item ? item.data.kind : item.kind;
      if (
        kind !== data[i].entity_kind ||
        item.entity_id !== data[i].entity_id ||
        item.revision !== data[i].revision ||
        (i > 0 &&
          kind === data[i - 1].entity_kind &&
          item.entity_id === data[i - 1].entity_id)
      )
        unavailable();
    }
    const last = result.items.at(-1);
    if (last && data.length > limit)
      result.next_cursor = page.encode([
        'data' in last ? last.data.kind : last.kind,
        last.entity_id,
      ]);
    if (replay)
      return referenceReplayPageSchema.parse({
        items: result.items.map((reference, i) => ({
          reference,
          occurred_at: new Date(
            data[i].created_at.replace(' ', 'T') + 'Z',
          ).toISOString(),
          previous: payload(data[i].previous),
        })),
        next_cursor: result.next_cursor,
      });
    return result;
  }
  async logs(input: unknown, key: string) {
    const { after, include_detail, limit, cursor } = parse(
      logRecoveryQuerySchema,
      input,
    );
    const since = after ? new Date(after).toISOString() : null;
    const page = cursors(
      key,
      ['logs', since, include_detail],
      z.tuple([z.iso.datetime(), z.uuid()]),
    );
    const position = page.decode(cursor);
    // The event clock and the DB insert clock may differ. Replay the original wire value.
    const time = "o.payload->>'$.received_at'";
    const data = await rows<{
      log_id: string;
      log_body: unknown;
      detail_body: unknown;
    }>(
      this.db,
      `
      SELECT o.log_id,o.payload AS log_body,${include_detail ? 'd.payload' : 'NULL'} AS detail_body
      FROM lms_outbox o
      ${include_detail ? "LEFT JOIN lms_outbox d ON d.log_id=o.log_id AND d.event_type='lms.learning_detail.recorded'" : ''}
      WHERE o.event_type='lms.learning_log.recorded'
      ${position ? `AND (${time},o.log_id) > (?,?)` : since ? `AND ${time} > ?` : ''}
      ORDER BY ${time},o.log_id LIMIT ${limit + 1}`,
      position ?? (since ? [since] : []),
    );
    const result = logRecoveryPageSchema.parse({
      items: data.slice(0, limit).map((row) => ({
        log: payload(row.log_body),
        detail: payload(row.detail_body),
      })),
      next_cursor: null,
    });
    for (const [i, { log, detail }] of result.items.entries()) {
      const expected =
        include_detail &&
        (log.content_type === 'video' || log.event_name === 'quiz_submit');
      if (log.log_id !== data[i].log_id || Boolean(detail) !== expected)
        unavailable();
    }
    const last = result.items.at(-1)?.log;
    if (last && data.length > limit)
      result.next_cursor = page.encode([last.received_at, last.log_id]);
    return result;
  }
}
