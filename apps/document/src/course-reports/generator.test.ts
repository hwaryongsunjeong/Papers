import { afterEach, it, expect, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import { CourseSentenceGenerator, evidenceFor } from './generator.js';
import { computeCourses } from '../course-analytics/compute.js';
import { courseFixture } from '../course-analytics/fixture.js';
import { periods } from '../dashboard/period.js';
import { randomUUID } from 'node:crypto';
import { renderCourseReport } from './render.js';
import { courseReportDataSchema } from '@papers/schemas';
const now = new Date('2026-12-16T00:00:00Z');
const analytics = computeCourses(
  courseFixture(),
  periods(now)[0],
  randomUUID(),
  now.toISOString(),
)[0];
const evidence = evidenceFor(analytics);
const original = {
  url: process.env.DOCUMENT_REPORT_GENERATOR_URL,
  token: process.env.DOCUMENT_REPORT_GENERATOR_TOKEN,
};
let server: Server | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  if (server) {
    await new Promise<void>((r) => server!.close(() => r()));
    server = undefined;
  }
  for (const [key, value] of Object.entries({
    DOCUMENT_REPORT_GENERATOR_URL: original.url,
    DOCUMENT_REPORT_GENERATOR_TOKEN: original.token,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});
async function endpoint(content: unknown, status = 200) {
  server = createServer(async (req, res) => {
    let text = '';
    for await (const b of req) text += b;
    expect(req.headers.authorization).toBe('Bearer test');
    expect(JSON.parse(text).model).toBe('document-report');
    expect(JSON.parse(text).chat_template_kwargs).toEqual({
      enable_thinking: false,
    });
    expect(JSON.parse(text).response_format.type).toBe('json_schema');
    expect(text).not.toContain('guardian_email');
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(content) } }],
      }),
    );
  });
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  process.env.DOCUMENT_REPORT_GENERATOR_URL =
    'http://127.0.0.1:' +
    (server.address() as { port: number }).port +
    '/v1/chat/completions';
  process.env.DOCUMENT_REPORT_GENERATOR_TOKEN = 'test';
}
it('renders factual snapshot with explicit template fallback when unconfigured', async () => {
  delete process.env.DOCUMENT_REPORT_GENERATOR_URL;
  const result = await new CourseSentenceGenerator().generate(evidence);
  expect(result.source).toBe('template');
  const report = courseReportDataSchema.parse({
    kind: 'lms_course',
    version: 1,
    data: {
      generated_at: now.toISOString(),
      text_source: result.source,
      analytics,
      evidence,
      insights: result.insights,
      improvements: [],
    },
  });
  const rendered = renderCourseReport(report);
  expect(JSON.stringify(rendered)).toContain('원인 가설(미확정)');
  expect(JSON.stringify(rendered)).toContain('완강 1명');
  const body = JSON.stringify(rendered);
  expect(body).toContain('같은 분류·난이도 완강률');
  expect(body).toContain('별점 분포');
  expect(body).toContain(
    JSON.stringify([analytics.questions[0].prompt, '3', '1']),
  );
});
it('accepts bounded structured suggestions linked to known evidence', async () => {
  await endpoint({
    insights: [
      {
        evidence_id: 'completion',
        hypothesis: '학습 흐름 확인이 필요할 수 있습니다.',
        suggestion: '단계별 기록을 검토해 주세요.',
      },
    ],
  });
  expect(
    (await new CourseSentenceGenerator().generate(evidence, ['completion']))
      .source,
  ).toBe('model');
});
it.each([
  {
    insights: [
      { evidence_id: 'invented', hypothesis: '원인', suggestion: '제안' },
    ],
  },
  {
    insights: [
      {
        evidence_id: 'completion',
        hypothesis: '성공률 99%',
        suggestion: '제안',
      },
    ],
  },
  {
    insights: [
      { evidence_id: 'completion', hypothesis: '<script>', suggestion: '제안' },
    ],
  },
  ...[
    '９９점',
    'ftp://example.org',
    'www.example.org',
    '  ',
    '가'.repeat(221),
  ].map((hypothesis) => ({
    insights: [{ evidence_id: 'completion', hypothesis, suggestion: '검토' }],
  })),
  { insights: [] },
])('falls back on ungrounded/malformed model output', async (value) => {
  await endpoint(value);
  expect(
    (await new CourseSentenceGenerator().generate(evidence, ['completion']))
      .source,
  ).toBe('template');
});
it.each([429, 503])(
  'marks temporary HTTP %i failures for one queued retry',
  async (status) => {
    await endpoint({}, status);
    expect(
      await new CourseSentenceGenerator().generate(evidence),
    ).toMatchObject({
      source: 'template',
      model: null,
      retryable: true,
    });
  },
);
it('does not repeat an unauthorized gateway call', async () => {
  await endpoint({}, 401);
  expect(
    await new CourseSentenceGenerator().generate(evidence),
  ).not.toHaveProperty('retryable');
});
it('does not infer causes or call the model for an empty cohort', async () => {
  await endpoint({
    insights: [
      { evidence_id: 'completion', hypothesis: '추측', suggestion: '제안' },
    ],
  });
  const fetch = vi.spyOn(globalThis, 'fetch');
  const result = await new CourseSentenceGenerator().generate(evidence, []);
  expect(fetch).not.toHaveBeenCalled();
  expect(result.source).toBe('template');
  expect(
    result.insights.every((i) => i.hypothesis.includes('확정할 수 없습니다')),
  ).toBe(true);
});
it('rejects model claims for excluded evidence', async () => {
  await endpoint({
    insights: [{ evidence_id: 'quiz', hypothesis: '추측', suggestion: '제안' }],
  });
  expect(
    (await new CourseSentenceGenerator().generate(evidence, ['completion']))
      .source,
  ).toBe('template');
});

it.each([1, 2])(
  'rejects missing or repeated evidence (%i answers)',
  async (count) => {
    await endpoint({
      insights: Array(count).fill({
        evidence_id: 'completion',
        hypothesis: '가설',
        suggestion: '제안',
      }),
    });
    expect(
      (
        await new CourseSentenceGenerator().generate(evidence, [
          'completion',
          'quiz',
        ])
      ).source,
    ).toBe('template');
  },
);
it('distinguishes missing data from a small sample without assigning a causal probability', () => {
  const sample = structuredClone(analytics);
  sample.course.cohort_learners = 0;
  sample.course.quiz_attempts = 9;
  sample.course.reviews = 10;
  const facts = evidenceFor(sample);
  expect(facts[0].text).toContain('자료 없음');
  expect(facts[1].text).toContain('표본 부족');
  expect(facts[2].text).toContain('추가 검증');
});
