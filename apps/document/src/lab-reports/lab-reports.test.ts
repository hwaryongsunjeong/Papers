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
import { generateLabReportSummary } from './summary.js';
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
  it('generates AI comparison summary via shared gateway and falls back safely', async () => {
    const e = labReportEventSchema.parse(labFixture());
    vi.stubEnv('DOCUMENT_REPORT_GENERATOR_URL', '');
    vi.stubEnv('DOCUMENT_REPORT_GENERATOR_TOKEN', '');
    expect(await generateLabReportSummary(e.payload)).toBeNull();

    vi.stubEnv(
      'DOCUMENT_REPORT_GENERATOR_URL',
      'http://llm-gateway.ailab.svc.cluster.local:4000/v1/chat/completions',
    );
    vi.stubEnv('DOCUMENT_REPORT_GENERATOR_TOKEN', 'test-token');
    vi.stubEnv('DOCUMENT_REPORT_GENERATOR_MODEL', 'document-report');

    const failFetch = (async () =>
      new Response('err', { status: 503 })) as typeof fetch;
    expect(await generateLabReportSummary(e.payload, failFetch)).toBeNull();

    const okFetch = (async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  highlights: ['정확도 지표가 가장 높습니다.'],
                  tradeoffs: '응답 속도와 정확도 간 트레이드오프가 있습니다.',
                  recommendation: '목적에 따라 후보 모델을 선택하세요.',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    const summary = await generateLabReportSummary(e.payload, okFetch);
    expect(summary?.model).toBe('document-report');
    const text = plainText(renderLabReport(e.payload, summary));
    expect(text).toContain('AI 종합 비교 요약 (document-report · 참고용)');
    expect(text).toContain('정확도 지표가 가장 높습니다.');
    expect(text).toContain('도입 검토 의견:');
  });
});
