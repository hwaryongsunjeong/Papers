import { expect, it, vi, afterEach } from 'vitest';
import {
  aspects,
  gateway,
  GatewayUnavailable,
  maskReview,
  validateOutput,
} from './model.js';
const token = 'test-only';
const endpoint = 'http://127.0.0.1:4000/v1/chat/completions';
const analyze = gateway(endpoint, token);
const review = '진도가 빠르고 진도 저장이 안 돼요';
const mention = {
  aspect_key: 'platform',
  polarity: 'negative',
  keyword: '진도 저장이 안 돼요',
};
const valid = { sentiment: 'negative', mentions: [mention] };
afterEach(() => {
  vi.unstubAllGlobals();
});
it('accepts only the 13 supported aspects and verbatim evidence', () => {
  expect(Object.keys(aspects)).toHaveLength(13);
  for (const aspect_key of Object.keys(aspects)) {
    const value = { ...valid, mentions: [{ ...mention, aspect_key }] };
    expect(validateOutput(value, review)).toEqual(value);
  }
});
it('retains both polarities on the same aspect', () => {
  const value = {
    sentiment: 'neutral',
    mentions: [
      mention,
      { ...mention, polarity: 'positive', keyword: '재생은 잘 돼요' },
    ],
  };
  expect(validateOutput(value, review + '. 재생은 잘 돼요')).toEqual(value);
  expect(
    validateOutput({ sentiment: 'neutral', mentions: [] }, '수강했습니다'),
  ).toHaveProperty('mentions', []);
});
it.each([
  [mention, mention],
  [{ ...mention, keyword: '좋았어요' }],
  [{ ...mention, keyword: ' ' }],
  [{ ...mention, aspect_key: 'other' }],
  [{ ...mention, content_id: 'forged' }],
  [{ ...mention, polarity: 'neutral' }],
])('rejects fabricated or invalid results %#', (...mentions) => {
  expect(() => validateOutput({ ...valid, mentions }, review)).toThrow();
});
it('masks contact details and blocks external endpoints', () => {
  expect(
    maskReview('010-0000-1111 a@b.kr https://example.org 익명'),
  ).not.toMatch(/010|a@|example/);
  expect(() =>
    gateway('https://example.org/v1/chat/completions', token),
  ).toThrow();
});
it.each([401, 403, 404, 429, 503])('defers gateway HTTP %i', async (status) => {
  vi.stubGlobal('fetch', async () => new Response('', { status }));
  await expect(analyze(review)).rejects.toBeInstanceOf(GatewayUnavailable);
});
it('rejects truncated or oversized output', async () => {
  for (const body of [
    'x'.repeat(65537),
    JSON.stringify({
      choices: [
        {
          finish_reason: 'length',
          message: { content: JSON.stringify(valid) },
        },
      ],
    }),
  ]) {
    vi.stubGlobal('fetch', async () => new Response(body));
    await expect(analyze(review)).rejects.toThrow();
  }
});

it('accepts the dedicated ABSA service and excludes the shared master-key gateway', () => {
  expect(
    gateway(
      'http://lms-absa-gateway.lms.svc.cluster.local:4000/v1/chat/completions',
      token,
    ),
  ).toBeTypeOf('function');
  expect(() =>
    gateway(
      'http://llm-gateway.ailab.svc.cluster.local:4000/v1/chat/completions',
      token,
    ),
  ).toThrow();
});

it('uses the alternate prompt only on a scheduled retry and keeps evidence checks', async () => {
  const prompts: string[] = [];
  vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    prompts.push(body.messages[0].content);
    return Response.json({
      choices: [{ message: { content: JSON.stringify(valid) } }],
    });
  });
  const mixed = '설명은 좋지만 진도 저장이 안 돼요';
  await analyze(review);
  await analyze(mixed);
  await analyze(review, true);
  await analyze(mixed, true);
  expect(prompts).toHaveLength(4);
  expect(prompts[0]).not.toBe(prompts[1]);
  expect(prompts[2]).toBe(prompts[1]);
  expect(prompts[3]).toBe(prompts[0]);
  await expect(analyze('실습이 유익해요', true)).rejects.toThrow(
    'INVALID_EVIDENCE',
  );
});
