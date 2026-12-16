import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
export async function checkReviews({ db, base }) {
  const track = 'integer-m1',
    user = 'learner01';
  const get = async (path, status = 200) => {
    const r = await fetch(base + path);
    assert.equal(r.status, status, await r.clone().text());
    return r.json();
  };
  const save = async (
    body,
    status = 200,
    u = user,
    origin = 'http://localhost:3001',
  ) => {
    const r = await fetch(`${base}/v1/learners/${u}/reviews/${track}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    });
    assert.equal(r.status, status, await r.clone().text());
    return r.json();
  };
  const own = () => get(`/v1/learners/${user}/reviews/${track}`);
  assert.equal((await own()).review, null);
  assert.equal(
    (await get('/v1/learners/learner05/reviews/' + track)).can_review,
    false,
  );
  const first = {
    request_id: randomUUID(),
    expected_version: 0,
    rating: 4,
    text: '설명이 차근차근 이해됩니다.',
  };
  await save(first, 403, user, 'https://outside.example');
  for (const patch of [
    { rating: 0 },
    { rating: 5.5 },
    { text: '  ' },
    { text: 'x'.repeat(2001) },
    { completed_at_review: true },
    { analysis: { status: 'completed' } },
  ])
    await save({ ...first, ...patch }, 400);
  const blocked = await save(first, 409, 'learner05');
  assert.equal(blocked.code, 'NOT_ENROLLED');
  await get('/v1/tracks/missing/reviews', 404);
  await get('/v1/learners/missing/reviews/' + track, 404);
  const made = await save(first, 201);
  assert.equal(made.completed_at_review, false);
  assert.equal(made.version, 1);
  assert.equal(made.analysis, undefined);
  assert.equal(made.guardian_email, undefined);
  assert.equal((await save(first)).review_id, made.review_id);
  await save({ ...first, rating: 1 }, 409);
  const noOp = await save({
    ...first,
    request_id: randomUUID(),
    expected_version: 1,
  });
  assert.equal(noOp.version, 1);
  // Complete the enrollment later: the first-review classification must remain unchanged.
  await db.query(
    'UPDATE enrollment SET completed_at=UTC_TIMESTAMP(3) WHERE user_id=? AND track_id=?',
    [user, track],
  );
  const update = {
    request_id: randomUUID(),
    expected_version: 1,
    rating: 5,
    text: first.text,
  };
  const updated = await save(update);
  assert.equal(updated.version, 2);
  assert.equal(updated.completed_at_review, false);
  assert.equal((await save(first)).version, 2); // old retry returns current state, never reverts text/rating
  await save({ ...update, request_id: randomUUID(), rating: 2 }, 409);
  const attempts = [1, 2].map((rating) => ({
    ...update,
    rating,
    request_id: randomUUID(),
    expected_version: 2,
  }));
  const race = await Promise.all(
    attempts.map((input) =>
      fetch(`${base}/v1/learners/${user}/reviews/${track}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3001',
        },
        body: JSON.stringify(input),
      }),
    ),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
  const current = (await own()).review;
  // Inject a completed analysis to verify rating-only preservation; no external model is called.
  const analysis = {
    status: 'completed',
    sentiment: 'positive',
    sentiment_score: 0.8,
    model_name: 'test-model',
    model_version: 'test-v1',
    analyzed_at: new Date().toISOString(),
  };
  const mentions = [
    {
      aspect_key: 'delivery',
      polarity: 'positive',
      keyword: '이해',
      content_id: null,
    },
  ];
  await db.query(
    'UPDATE course_review SET analysis=?,mentions=? WHERE review_id=?',
    [JSON.stringify(analysis), JSON.stringify(mentions), made.review_id],
  );
  const ratingOnly = await save({
    ...update,
    request_id: randomUUID(),
    expected_version: current.version,
    rating: current.rating === 5 ? 4 : 5,
  });
  const [preserved] = await db.query(
    'SELECT analysis,mentions,text_version FROM course_review WHERE review_id=?',
    [made.review_id],
  );
  assert.deepEqual(preserved[0].analysis, analysis);
  assert.deepEqual(preserved[0].mentions, mentions);
  assert.equal(preserved[0].text_version, 1);
  const newText = await save({
    request_id: randomUUID(),
    expected_version: ratingOnly.version,
    rating: ratingOnly.rating,
    text: '본문을 고쳤습니다.',
  });
  const [reset] = await db.query(
    'SELECT analysis,mentions,text_version FROM course_review WHERE review_id=?',
    [made.review_id],
  );
  assert.equal(reset[0].analysis.status, 'pending');
  assert.deepEqual(reset[0].mentions, []);
  assert.equal(reset[0].text_version, 2);
  const failure = {
    request_id: randomUUID(),
    expected_version: newText.version,
    rating: 1,
    text: '롤백할 내용',
  };
  await db.query(
    "CREATE TRIGGER fail_review_outbox BEFORE INSERT ON lms_outbox FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
  );
  try {
    await save(failure, 503);
  } finally {
    await db.query('DROP TRIGGER fail_review_outbox');
  }
  assert.deepEqual((await own()).review, newText);
  const [rolled] = await db.query(
    'SELECT COUNT(*) AS n FROM review_request WHERE request_id=?',
    [failure.request_id],
  );
  assert.equal(rolled[0].n, 0);
  await save(failure);
  // Other learners, including a first-time completed learner; identical concurrent creates yield one review/event.
  for (let i = 2; i <= 5; i++) {
    const id = 'learner0' + i;
    await db.query(
      'INSERT INTO enrollment(user_id,track_id,enrolled_at,completed_at) VALUES(?,?,UTC_TIMESTAMP(3),UTC_TIMESTAMP(3)) ON DUPLICATE KEY UPDATE completed_at=UTC_TIMESTAMP(3)',
      [id, track],
    );
    const body = {
      request_id: randomUUID(),
      expected_version: 0,
      rating: i === 5 ? 1 : i,
      text: '학습자 ' + i + ' 수강평',
    };
    if (i === 2) {
      const pair = await Promise.all(
        [0, 1].map(() =>
          fetch(`${base}/v1/learners/${id}/reviews/${track}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Origin: 'http://localhost:3001',
            },
            body: JSON.stringify(body),
          }),
        ),
      );
      assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201]);
    } else {
      const r = await save(body, 201, id);
      assert.equal(r.completed_at_review, true);
    }
  }
  for (const sort of ['created_at:desc', 'rating:asc', 'rating:desc']) {
    let cursor,
      all = [];
    do {
      const page = await get(
        `/v1/tracks/${track}/reviews?limit=2&sort=${sort}${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`,
      );
      all.push(...page.items);
      cursor = page.next_cursor;
    } while (cursor);
    assert.equal(all.length, 5);
    assert.equal(new Set(all.map((r) => r.review_id)).size, 5);
    if (sort.startsWith('rating'))
      assert.deepEqual(
        all.map((r) => r.rating),
        all
          .map((r) => r.rating)
          .sort((a, b) => (sort === 'rating:asc' ? a - b : b - a)),
      );
  }
  const page = await get(`/v1/tracks/${track}/reviews?limit=2`);
  await get(`/v1/tracks/${track}/reviews?cursor=broken`, 400);
  await get(
    `/v1/tracks/${track}/reviews?cursor=${page.next_cursor}&sort=rating:asc`,
    400,
  );
  await get(`/v1/tracks/python-first/reviews?cursor=${page.next_cursor}`, 400);
  await get(`/v1/tracks/${track}/reviews?limit=101`, 400);
  const detail = await get('/v1/tracks/' + track),
    list = await get('/v1/tracks');
  assert.equal(detail.review_count, 5);
  assert.equal(detail.rating_average, 2.2);
  assert.equal(
    list.items.find((t) => t.track_id === track).rating_average,
    2.2,
  );
  console.log(
    'PASS: review validation/origin/enrollment, create/update/idempotency/concurrency, immutable completion, rating-only analysis preservation/body reset, atomic outbox rollback, public masking, cursor sorts and real aggregates',
  );
  return { track };
}
