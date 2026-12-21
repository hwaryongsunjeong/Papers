// Disposable, freshly migrated and seeded databases only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { database, rows, write } from '@papers/server';
import { Reviews } from '../dist/reviews.js';
import { gateway } from '../dist/absa/model.js';
import { requeue, queueHealth } from '../dist/absa/operations.js';
import { processReview } from '../dist/absa/worker.js';
import { OutboxPublisher } from '../dist/events/publisher.js';
import { LearningReceiver } from '../../document/dist/learning/receiver.js';
import { CourseQueries } from '../../document/dist/course-analytics/query.js';
import { computeCourses } from '../../document/dist/course-analytics/compute.js';

for (const key of ['LMS', 'DOCUMENT']) {
  assert.equal(process.env[key + '_DB_HOST'], '127.0.0.1');
  assert.equal(process.env[key + '_DB_TUNNEL_PORT'], undefined);
  assert.match(
    process.env[key + '_DB_NAME'] ?? '',
    /^absa_(lms|doc)_[a-z0-9]+$/,
  );
}
const db = database('lms'),
  doc = database('document'),
  reviews = new Reviews();
const answer = {
  sentiment: 'neutral',
  mentions: [
    {
      aspect_key: 'explanation',
      polarity: 'positive',
      keyword: '설명이 좋아요',
    },
    { aspect_key: 'pace', polarity: 'negative', keyword: '진도가 너무 빨라요' },
  ],
};
let calls = 0,
  status = 200,
  reply = answer;
const server = createServer(async (req, res) => {
  let body = '';
  for await (const chunk of req) body += chunk;
  const input = JSON.parse(body);
  assert.equal(req.headers.authorization, 'Bearer local-test');
  assert.equal(input.model, 'lms-absa');
  assert.equal(input.response_format.type, 'json_schema');
  assert.doesNotMatch(body, /learner01|example\.com|010-1234|guardian_email/);
  calls++;
  res.writeHead(status);
  res.end(
    JSON.stringify({
      choices: [
        { finish_reason: 'stop', message: { content: JSON.stringify(reply) } },
      ],
    }),
  );
});
try {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const analyze = gateway(
    'http://127.0.0.1:' + server.address().port + '/v1/chat/completions',
    'local-test',
  );
  const work = (f = analyze) => processReview(db, f);
  const user = 'learner01';
  const [{ track_id: track }] = await rows(
    db,
    'SELECT track_id FROM track ORDER BY track_id LIMIT 1',
  );
  assert.equal(
    (await rows(db, 'SELECT review_id FROM course_review LIMIT 1')).length,
    0,
  );
  await write(
    db,
    'INSERT INTO enrollment(user_id,track_id,enrolled_at) VALUES(?,?,UTC_TIMESTAMP(3))',
    [user, track],
  );
  const save = (text, expected_version, rating = 4) =>
    reviews.save(user, track, {
      text,
      expected_version,
      rating,
      request_id: randomUUID(),
    });
  const current = async () =>
    (await rows(db, 'SELECT * FROM course_review'))[0];
  const due = () =>
    write(db, 'UPDATE course_review SET analysis_due_at=UTC_TIMESTAMP(3)');
  const text =
    '설명이 좋아요. 진도가 너무 빨라요. test@example.com 010-1234-5678';
  await save(text, 0);
  let concurrent;
  const first = await work(async (body) => {
    concurrent = await work();
    await save(text, 1, 5);
    return analyze(body);
  });
  assert.equal(concurrent, 'idle');
  assert.equal(first, 'completed');
  assert.equal(calls, 1);
  assert.equal((await current()).rating, 5);
  assert.equal((await current()).version, 3);
  const own = (await reviews.own(user, track)).review;
  assert.equal(own.version, 2);
  assert.ok(!('analysis' in own));
  await save(text, 2, 4);
  assert.equal(await work(), 'idle');
  assert.equal((await current()).analysis_status, 'completed');
  const events = [];
  const publisher = new OutboxPublisher(db, async (e) => {
    if (e.type === 'lms.review.changed') events.push(e);
  });
  for (let n = 0; n < 200; n++)
    if ((await publisher.runOnce()) === 'idle') break;
  events.sort((a, b) => a.payload.source_version - b.payload.source_version);
  assert.deepEqual(
    events.map((e) => e.payload.source_version),
    [1, 2, 3, 4],
  );
  const receiver = new LearningReceiver(doc);
  for (const e of events.toReversed())
    assert.equal(await receiver.accept(JSON.stringify(e)), 'stored');
  assert.equal(await receiver.accept(JSON.stringify(events[3])), 'duplicate');
  const [copy] = await rows(
    doc,
    'SELECT source_version,analysis,mentions FROM document_lms_review',
  );
  assert.equal(copy.source_version, 4);
  assert.deepEqual(
    copy.mentions,
    answer.mentions.map((m) => ({ ...m, content_id: null })),
  );
  const [report] = computeCourses(
    {
      references: [
        {
          kind: 'track',
          track_id: track,
          title: '테스트',
          category_id: 'math',
          category_name: '수학',
          difficulty: 'basic',
        },
      ],
      logs: [],
      details: [],
      completions: [],
      reviews: [
        {
          ...events[3].payload,
          analysis: copy.analysis,
          mentions: copy.mentions,
        },
      ],
    },
    {
      kind: 'd7',
      from: '2000-01-01T00:00:00.000Z',
      to: '2100-01-01T00:00:00.000Z',
    },
    randomUUID(),
    new Date().toISOString(),
  );
  assert.equal(report.reviews.analysis.neutral, 1);
  assert.deepEqual(
    report.reviews.aspects.map((a) => [
      a.aspect_key,
      a.positive_reviews,
      a.negative_reviews,
    ]),
    [
      ['explanation', 1, 0],
      ['pace', 0, 1],
    ],
  );
  console.log(
    'PASS HTTP mock, privacy, concurrency, rating change, edit version, outbox, reverse delivery, dedup and Document metrics',
  );
  await write(
    doc,
    `INSERT INTO document_course_analytics_period VALUES ('d7',?, '2000-01-01','2100-01-01',UTC_TIMESTAMP(3))`,
    [report.generation],
  );
  await write(doc, `INSERT INTO document_course_analytics VALUES ('d7',?,?)`, [
    track,
    JSON.stringify(report),
  ]);
  const reader = new CourseQueries({ session: async (req) => req });
  try {
    const staff = { role: 'STAFF', department_key: 'service', is_active: true };
    await assert.rejects(
      reader.read({ ...staff, department_key: 'other' }, { period: 'd7' }),
    );
    const { items } = await reader.read(staff, { period: 'd7' });
    assert.equal(items[0].rating_sum, 4);
    assert.deepEqual(items[0].review_analysis, report.reviews.analysis);
    const detail = await reader.read(staff, { period: 'd7' }, track);
    assert.deepEqual(detail.reviews, report.reviews);
    assert.doesNotMatch(
      JSON.stringify([items, detail]),
      /learner01|example\.com|010-1234|설명이 좋아요/,
    );
    console.log(
      'PASS dashboard authorization, summary totals, detail and privacy',
    );
  } finally {
    await reader.onModuleDestroy();
  }
  await save(text + ' 수정', 3);
  assert.equal(
    await work(async (body) => {
      await save(text + ' 재수정', 4);
      return analyze(body);
    }),
    'obsolete',
  );
  assert.equal((await current()).analysis_attempts, 0);
  status = 401;
  assert.equal(await work(), 'unavailable');
  assert.equal((await current()).analysis_attempts, 0);
  assert.equal(await work(), 'idle');
  status = 200;
  reply = {
    ...answer,
    mentions: [{ ...answer.mentions[0], keyword: '없는 문장' }],
  };
  for (const expected of ['retry', 'retry', 'failed']) {
    await due();
    assert.equal(await work(), expected);
    assert.equal(await work(), 'idle');
  }
  assert.equal((await current()).analysis_status, 'failed');
  assert.equal((await queueHealth(db)).failed, 1);
  const [candidate] = await requeue(db, 'failed', []);
  const target = candidate.review_id + ':' + candidate.version;
  await assert.rejects(requeue(db, 'failed', [target, target]));
  assert.equal((await current()).analysis_status, 'failed');
  const results = await Promise.allSettled([
    requeue(db, 'failed', [target]),
    requeue(db, 'failed', [target]),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal((await current()).analysis_attempts, 0);
  await write(
    db,
    'UPDATE course_review SET analysis_due_at=UTC_TIMESTAMP(3)-INTERVAL 16 MINUTE',
  );
  assert.equal((await queueHealth(db)).delayed, true);
  reply = answer;
  assert.equal(await work(), 'completed');
  await assert.rejects(requeue(db, 'absa-v2', []));
  await assert.rejects(requeue(db, 'absa-v999', []));
  await write(
    db,
    `UPDATE course_review SET analysis=JSON_SET(analysis,'$.model_version','absa-v1')`,
  );
  const [old] = await requeue(db, 'absa-v1', []);
  await requeue(db, 'absa-v1', [old.review_id + ':' + old.version]);
  assert.deepEqual((await current()).mentions, []);
  assert.equal((await reviews.own(user, track)).review.version, 5);
  console.log(
    'PASS retry, concurrency, rollback, overdue and version migration',
  );
  await save(text, 5);
  reply = answer;
  // Fault only the transaction's Outbox write. Keep real MySQL commit/rollback.
  const failingPool = {
    async getConnection() {
      const conn = await db.getConnection();
      return new Proxy(conn, {
        get(target, key) {
          if (key === 'execute')
            return (sql, args) => {
              if (sql.startsWith('INSERT INTO lms_outbox'))
                throw new Error('injected');
              return target.execute(sql, args);
            };
          const value = target[key];
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    },
  };
  await assert.rejects(processReview(failingPool, analyze), /injected/);
  assert.equal((await current()).analysis_status, 'pending');
  await due();
  assert.equal(await work(), 'completed');
  assert.equal((await reviews.own(user, track)).review.version, 6);
  console.log(
    'PASS stale result, outage deferral, bounded validation retries, recovery and atomic Outbox rollback',
  );
} finally {
  server.close();
  await Promise.all([db.end(), doc.end(), reviews.onModuleDestroy()]);
}
