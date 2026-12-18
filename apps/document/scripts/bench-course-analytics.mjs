// Run after build. Separate processes isolate V8 heaps and peak RSS.
// The source simulates decoded rows, not network or MySQL driver buffers.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { lmsEventEnvelopeSchema } from '@papers/schemas';
import { loadCourses } from '../dist/course-analytics/aggregate.js';
import { CourseRun } from '../dist/course-analytics/safeguards.js';
import { computeCourses } from '../dist/course-analytics/compute.js';
import { courseFixture } from '../dist/course-analytics/fixture.js';
import { periods, isoTime } from '../dist/dashboard/period.js';

const learners = Number(process.argv[2] ?? 600);
assert(Number.isInteger(learners) && learners > 0 && learners <= 1000);
const mode = process.argv[3];
if (!mode) {
  const measure = (which) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [fileURLToPath(import.meta.url), String(learners), which],
        { encoding: 'utf8' },
      ),
    );
  const before = measure('before'),
    after = measure('after');
  assert.equal(after.hash, before.hash);
  console.log(
    JSON.stringify({
      learners,
      before,
      after,
      rss_percent: Math.round((1000 * after.rss_mb) / before.rss_mb) / 10,
    }),
  );
  process.exit(0);
}
const start = performance.now();
const now = new Date('2026-12-16T00:00:00.000Z');
const ranges = periods(now, '2026-12-01', '2026-12-31');
const generation = '10000000-0000-4000-8000-000000000001';
const seed = courseFixture().references;
const refs = [];
function add(id, kind, extra = {}) {
  refs.push({
    entity_kind: kind,
    entity_id: id,
    revision: 1,
    payload: {
      ...seed.find((r) => r.kind === kind),
      [kind === 'learner' ? 'user_id' : kind + '_id']: id,
      ...extra,
    },
  });
}
for (let i = 0; i < learners; i++) add('u' + i, 'learner');
for (let i = 0; i < 6; i++) {
  const track_id = 't' + i,
    section_id = 's' + i;
  add(track_id, 'track');
  add(section_id, 'section', { track_id });
  add('v' + i, 'content', { track_id, section_id, duration_sec: 1260 });
  add('q' + i, 'content', {
    track_id,
    section_id,
    content_type: 'quiz',
    position: 2,
    duration_sec: null,
  });
}
const count = learners * 6;
const id = (i) =>
  Buffer.from(
    '10000000-0000-4000-8000-' + String(i).padStart(12, '0'),
  ).toString();
function log(i) {
  const event = Math.floor(i / count),
    track = i % 6;
  const row = {
    log_id: id(i),
    event_time: new Date(Date.UTC(2026, 11, 12, 0, 0, event * 30))
      .toISOString()
      .slice(0, 23)
      .replace('T', ' '),
    user_id: 'u' + (Math.floor(i / 6) % learners),
    track_id: 't' + track,
    content_id: (event === 0 ? 't' : event < 5 ? 'q' : 'v') + track,
    content_type: event === 0 ? 'track' : event < 5 ? 'quiz' : 'video',
    event_name:
      event === 0
        ? 'course_start'
        : event < 5
          ? 'quiz_start'
          : 'video_heartbeat',
    progress_status: 0,
    score: null,
  };
  if (mode === 'before')
    Object.assign(row, {
      received_at: row.event_time,
      copied_at: row.event_time,
      device_os: 'Other',
      schema_version: '1.0',
      batch_id: null,
      source_hash: createHash('sha256').update(row.log_id).digest('hex'),
    });
  return row;
}
function detail(i) {
  return {
    log_id: id(i + 5 * count),
    playback: {
      position_sec: Math.floor(i / count) * 30,
      prev_position_sec: null,
      playback_rate: 1,
    },
    answers: null,
  };
}
const sequence = (n, make, offset = 0) =>
  Array.from({ length: n }, (_, i) => make(i + offset));
const offset = { logs: 0, details: 0 };
const db = {
  async execute(sql) {
    await new Promise((resolve) => setImmediate(resolve));
    if (sql.includes('FROM document_lms_reference')) return [refs];
    const key = sql.includes('FROM document_learning_log')
      ? 'logs'
      : sql.includes('FROM document_learning_detail')
        ? 'details'
        : null;
    if (!key) return [[]];
    const logs = key === 'logs';
    const n = Math.min(
      Number(sql.split(' LIMIT ')[1]),
      (logs ? 47 : 42) * count - offset[key],
    );
    const rows = sequence(n, logs ? log : detail, offset[key]);
    offset[key] += n;
    return [rows];
  },
};
function baseline() {
  const envelope = {
    event_id: generation,
    version: 1,
    producer: 'lms_api',
    occurred_at: now.toISOString(),
  };
  const logs = sequence(47 * count, log);
  const details = sequence(42 * count, detail);
  const parse = (type, payload) =>
    lmsEventEnvelopeSchema.parse({ ...envelope, type, payload }).payload;
  return {
    references: refs.map((r) => r.payload),
    logs: logs.map((r) =>
      parse('lms.learning_log.recorded', {
        ...r,
        event_time: isoTime(r.event_time),
        received_at: isoTime(r.received_at),
      }),
    ),
    details: details.map((d) => parse('lms.learning_detail.recorded', d)),
    reviews: [],
    completions: [],
  };
}
const input =
  mode === 'before'
    ? baseline()
    : await loadCourses(db, new CourseRun(), ranges);
const hash = createHash('sha256');
for (const range of ranges)
  hash.update(
    JSON.stringify(computeCourses(input, range, generation, now.toISOString())),
  );
console.log(
  JSON.stringify({
    logs: input.logs.length,
    details: input.details.size ?? input.details.length,
    hash: hash.digest('hex'),
    rss_mb: Math.ceil(process.resourceUsage().maxRSS / 1024),
    duration_ms: Math.round(performance.now() - start),
  }),
);
