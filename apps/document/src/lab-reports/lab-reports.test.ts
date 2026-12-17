import { describe, expect, it, afterEach, vi } from 'vitest';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import {
  labReportEventSchema,
  labReportStatusesRequestSchema,
} from '@papers/schemas';
import { authorizeInternal, internalKey } from '../internal/access.js';
import { receiveLabReport } from './receiver.js';
import { renderLabReport } from './render.js';
import { plainText } from '../content.js';
import { labFixture } from './fixture.js';
afterEach(() => vi.unstubAllEnvs());
describe('AI Lab report boundary', () => {
  it('accepts actual producer nullable trace and score/error fields, retains measured evidence', () => {
    const e = labReportEventSchema.parse(labFixture());
    expect(e.traceparent).toBeNull();
    expect(e.payload.report_data.models[0].samples[0].score).toBe(0.9);
    const text = plainText(renderLabReport(e.payload));
    expect(text).toContain('모의 평가: 예');
    expect(text).toContain('정확도');
    expect(text).toContain('테스트 답변');
    expect(text).toContain('0.9');
  });
  it('rejects duplicate slots, wrong single-model scope, unsupported producer and excessive samples', () => {
    const e = labFixture();
    e.payload.report_data.models[1].slot = 0;
    expect(labReportEventSchema.safeParse(e).success).toBe(false);
    const single = labFixture();
    single.payload.scope = '0';
    expect(labReportEventSchema.safeParse(single).success).toBe(false);
    single.payload.report_data.models = [single.payload.report_data.models[0]];
    expect(labReportEventSchema.safeParse(single).success).toBe(true);
    expect(
      labReportEventSchema.safeParse({ ...single, producer: 'browser' })
        .success,
    ).toBe(false);
    single.payload.report_data.models[0].samples = Array(4).fill(
      single.payload.report_data.models[0].samples[0],
    );
    expect(labReportEventSchema.safeParse(single).success).toBe(false);
  });
  it('limits the internal batch and separates AI Lab credentials from RAG', () => {
    expect(
      labReportStatusesRequestSchema.safeParse({
        request_ids: Array.from({ length: 5 }, () => randomUUID()),
      }).success,
    ).toBe(false);
    vi.stubEnv('DOCUMENT_AILAB_TOKEN', 'a'.repeat(32));
    vi.stubEnv('DOCUMENT_RAG_TOKEN', 'r'.repeat(32));
    const req = (token: string) => ({ get: () => token }) as unknown as Request;
    expect(() => authorizeInternal(req(''), 'ailab')).toThrow();
    expect(() =>
      authorizeInternal(req('Bearer ' + 'r'.repeat(32)), 'ailab'),
    ).toThrow();
    expect(() =>
      authorizeInternal(req('Bearer ' + 'a'.repeat(32)), 'ailab'),
    ).not.toThrow();
    vi.stubEnv('DOCUMENT_RAG_TOKEN', 'a'.repeat(32));
    expect(() => internalKey('ailab')).toThrow();
  });
  it('acknowledges only after commit or durable dead-letter handoff', async () => {
    const ack = vi.fn(async () => {}),
      dead = vi.fn(async () => {});
    await receiveLabReport({ accept: async () => 'retry' }, 'body', dead, ack);
    expect(ack).not.toHaveBeenCalled();
    await expect(
      receiveLabReport(
        { accept: async () => 'dead' },
        'body',
        async () => {
          throw Error('queue offline');
        },
        ack,
      ),
    ).rejects.toThrow();
    expect(ack).not.toHaveBeenCalled();
    await receiveLabReport({ accept: async () => 'dead' }, 'body', dead, ack);
    expect(dead).toHaveBeenCalledOnce();
    expect(ack).toHaveBeenCalledOnce();
    await expect(
      receiveLabReport(
        {
          accept: async () => {
            throw Error('malformed');
          },
        },
        'body',
        dead,
        ack,
      ),
    ).rejects.toThrow();
    expect(ack).toHaveBeenCalledOnce();
  });
});
