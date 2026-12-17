import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { lmsLearningContentSchema, lmsQuizResultSchema } from '@papers/schemas';
export async function checkLearning({ db, base }) {
  const origin = 'http://localhost:3001';
  async function post(path, body, status = 200, headers = { Origin: origin }) {
    const r = await fetch(base + '/v1/learners/' + body.user_id + '/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(
      r.status,
      status,
      path + ':' + (body.event_name ?? 'quiz') + ':' + JSON.stringify(data),
    );
    return data;
  }
  const [videos] = await db.query(
    "SELECT content_id,duration_sec,track_id FROM content WHERE content_type='video' ORDER BY content_id",
  );
  const [quizzes] = await db.query(
    "SELECT content_id,track_id FROM content WHERE content_type='quiz' ORDER BY content_id",
  );
  const video = videos[0],
    quiz = quizzes.find((q) => q.track_id === video.track_id);
  const body = (content_id) => ({
    log_id: randomUUID(),
    event_time: new Date().toISOString(),
    user_id: 'learner05',
    content_id,
    device_os: 'Other',
  });
  const e = {
    ...body(video.content_id),
    event_name: 'video_start',
    position_sec: 0,
    watched_sec: 0,
    playback_rate: 1,
  };
  await post('events', e, 403, {});
  await post('events', { ...e, event_name: 'quiz_submit' }, 400);
  await post('events', { ...e, log_id: randomUUID(), user_id: 'missing' }, 404);
  await post(
    'events',
    { ...e, log_id: randomUUID(), position_sec: video.duration_sec + 1 },
    400,
  );
  await post(
    'events',
    {
      ...e,
      log_id: randomUUID(),
      event_name: 'video_complete',
      position_sec: 0,
      watched_sec: 0,
    },
    400,
  );
  const results = await Promise.all([post('events', e), post('events', e)]);
  assert.deepEqual(results[0], results[1]);
  await post('events', { ...e, position_sec: 1 }, 409);
  const [counts] = await db.query(
    'SELECT (SELECT COUNT(*) FROM learning_log WHERE log_id=?) AS logs,(SELECT COUNT(*) FROM lms_outbox WHERE log_id=?) AS events',
    [e.log_id, e.log_id],
  );
  assert.equal(counts[0].logs, 1);
  assert.equal(counts[0].events, 2);
  let complete = await post('events', {
    ...e,
    log_id: randomUUID(),
    event_name: 'video_complete',
    position_sec: video.duration_sec * 0.9,
    watched_sec: video.duration_sec * 0.9,
  });
  assert.equal(complete.completed, true);
  const older = {
    ...e,
    log_id: randomUUID(),
    event_time: new Date(Date.now() - 3600000).toISOString(),
    event_name: 'video_pause',
    position_sec: 1,
    watched_sec: 1,
  };
  await post('events', older);
  const progress = await (
    await fetch(
      base + `/v1/learners/learner05/contents/${video.content_id}/progress`,
    )
  ).json();
  assert.ok(progress.watched_sec >= video.duration_sec * 0.9);
  assert.ok(progress.position_sec > 1);
  assert.equal(progress.completed, true);
  const raw = await (
    await fetch(base + '/v1/contents/' + quiz.content_id)
  ).json();
  const publicQuiz = lmsLearningContentSchema.parse(raw);
  assert.ok(!JSON.stringify(raw).includes('correct_choice'));
  assert.ok(!JSON.stringify(raw).includes('explanation'));
  const [answers] = await db.query(
    'SELECT question_id,correct_choice_index AS choice_index FROM question WHERE content_id=? ORDER BY position',
    [quiz.content_id],
  );
  const submission = { ...body(quiz.content_id), answers };
  await post('quiz-submissions', { ...submission, score: 100 }, 400);
  await post(
    'quiz-submissions',
    { ...submission, answers: [answers[0], ...answers.slice(0, -1)] },
    400,
  );
  await post(
    'quiz-submissions',
    {
      ...submission,
      answers: answers.map((a) => ({ ...a, choice_index: 99 })),
    },
    400,
  );
  const [a, b] = await Promise.all([
    post('quiz-submissions', submission),
    post('quiz-submissions', submission),
  ]);
  assert.deepEqual(a, b);
  lmsQuizResultSchema.parse(a);
  assert.equal(a.score, 100);
  assert.equal(a.completed, true);
  const second = await post('quiz-submissions', {
    ...submission,
    log_id: randomUUID(),
    answers: answers.map((a) => ({
      ...a,
      choice_index: (a.choice_index + 1) % 4,
    })),
  });
  assert.equal(second.score, 0);
  const [saved] = await db.query(
    'SELECT COUNT(*) AS n FROM quiz_response WHERE log_id=?',
    [submission.log_id],
  );
  assert.equal(saved[0].n, answers.length);
  const enrollments = await (
    await fetch(base + '/v1/learners/learner05/enrollments')
  ).json();
  assert.ok(
    enrollments.items
      .find((x) => x.track_id === video.track_id)
      .completed_content_ids.includes(video.content_id),
  );
  const isolated = await (
    await fetch(base + '/v1/learners/learner04/enrollments')
  ).json();
  assert.deepEqual(isolated.items, []);
  await post(
    'events',
    {
      ...e,
      log_id: randomUUID(),
      event_time: new Date(Date.now() - 25 * 3600000).toISOString(),
    },
    400,
  );
  const [trackRows] = await db.query(
    "SELECT content_id FROM content WHERE track_id=? AND content_type='track'",
    [video.track_id],
  );
  const courseEvent = {
    ...body(trackRows[0].content_id),
    event_name: 'course_start',
  };
  await post('events', courseEvent);
  const [courseMessages] = await db.query(
    'SELECT event_type FROM lms_outbox WHERE log_id=?',
    [courseEvent.log_id],
  );
  assert.deepEqual(
    courseMessages.map((x) => x.event_type),
    ['lms.learning_log.recorded'],
  );
  const unanswered = await post('quiz-submissions', {
    ...submission,
    log_id: randomUUID(),
    answers: answers.map((a) => ({ ...a, choice_index: null })),
  });
  assert.equal(unanswered.score, 0);
  const [sectionRows] = await db.query(
    'SELECT section_id FROM section WHERE track_id=? ORDER BY position LIMIT 1',
    [video.track_id],
  );
  for (let i = 0; i < 4; i++)
    await db.query(
      "INSERT INTO content(content_id,content_type,difficulty,track_name,track_id,section_id,position,title,duration_sec) SELECT ?, 'video',difficulty,track_name,track_id,?,?,'완강 경계 검증',10 FROM content WHERE content_id=?",
      ['boundary-' + i, sectionRows[0].section_id, 100 + i, video.content_id],
    );
  await db.query(
    "INSERT IGNORE INTO completion(user_id,content_id,completed_at) SELECT 'learner05',content_id,UTC_TIMESTAMP(3) FROM content WHERE track_id=? AND content_type IN ('video','quiz') AND content_id NOT IN ('boundary-2','boundary-3')",
    [video.track_id],
  );
  await post('events', {
    ...e,
    log_id: randomUUID(),
    content_id: 'boundary-2',
    event_name: 'video_complete',
    position_sec: 9,
    watched_sec: 9,
  });
  const boundary = await (
    await fetch(base + '/v1/learners/learner05/enrollments')
  ).json();
  const finished = boundary.items.find((x) => x.track_id === video.track_id);
  assert.equal(finished.progress, 90);
  assert.equal(finished.completed, true);
  // A failure writing the outbox must roll back log, progress and enrollment together.
  await db.query(
    "CREATE TRIGGER fail_learning_outbox BEFORE INSERT ON lms_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  const rollback = {
    ...body(video.content_id),
    user_id: 'learner04',
    event_name: 'video_complete',
    position_sec: video.duration_sec,
    watched_sec: video.duration_sec,
    playback_rate: 1,
  };
  try {
    await post('events', rollback, 503);
    const [rows] = await db.query(
      'SELECT (SELECT COUNT(*) FROM learning_log WHERE log_id=?) AS logs,(SELECT COUNT(*) FROM enrollment WHERE user_id=?) AS enrollments,(SELECT COUNT(*) FROM completion WHERE user_id=?) AS completions',
      [rollback.log_id, 'learner04', 'learner04'],
    );
    assert.deepEqual(
      { ...rows[0] },
      { logs: 0, enrollments: 0, completions: 0 },
    );
  } finally {
    await db.query('DROP TRIGGER fail_learning_outbox');
  }
  console.log(
    'PASS: actual learning writes, origin and input checks, server quiz grading, duplicate/concurrent retry, old events, learner isolation, transactional outbox rollback',
  );
}
