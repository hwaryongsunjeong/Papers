import assert from 'node:assert/strict';
export async function checkReviewsBrowser({ page, origin, db }) {
  const track = 'python-first';
  await page.goto(origin + '/courses/' + track);
  await page.getByLabel('체험 학습자').selectOption('learner01');
  const section = page.locator('#reviews:visible'),
    text = section.getByRole('textbox', { name: '수강평 내용' });
  await text.waitFor();
  await section
    .getByRole('radio', { name: '5점', exact: true })
    .locator('..')
    .click();
  await text.fill('브라우저에서 작성한 수강평입니다.');
  const requests = [];
  await page.route(
    `**/api/catalog/learners/learner01/reviews/${track}`,
    async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      requests.push(route.request().postDataJSON());
      if (requests.length === 1)
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: '{}',
        });
      else await route.continue();
    },
  );
  await section
    .getByRole('button', { name: '수강평 등록', exact: true })
    .click();
  await section.getByRole('alert').waitFor();
  assert.equal(await text.inputValue(), '브라우저에서 작성한 수강평입니다.');
  await section.getByRole('button', { name: '수강평 저장 다시 시도' }).click();
  await section.getByText('수강평을 저장했습니다.', { exact: true }).waitFor();
  assert.deepEqual(requests[0], requests[1]);
  await page.unroute(`**/api/catalog/learners/learner01/reviews/${track}`);
  await section
    .getByRole('list', { name: '수강평 목록' })
    .getByText('브라우저에서 작성한 수강평입니다.')
    .waitFor();
  await page.getByText('5.0 · 수강평 1개', { exact: false }).waitFor();
  await page.reload();
  await text.waitFor();
  assert.equal(await text.inputValue(), '브라우저에서 작성한 수강평입니다.');
  await section
    .getByRole('radio', { name: '3점', exact: true })
    .locator('..')
    .click();
  await text.fill('내용을 수정했습니다.');
  await section.getByRole('button', { name: '수강평 수정 저장' }).click();
  await section.getByText('수강평을 저장했습니다.', { exact: true }).waitFor();
  await section
    .getByRole('list', { name: '수강평 목록' })
    .getByText('내용을 수정했습니다.')
    .waitFor();
  const [saved] = await db.query(
    'SELECT rating,text,version FROM course_review WHERE user_id=? AND track_id=?',
    ['learner01', track],
  );
  assert.equal(saved[0].rating, 3);
  assert.equal(saved[0].version, 2);
  await db.query(
    'UPDATE course_review SET version=version+1 WHERE user_id=? AND track_id=?',
    ['learner01', track],
  );
  await text.fill('충돌 입력');
  await section.getByRole('button', { name: '수강평 수정 저장' }).click();
  await section.getByRole('button', { name: '최신 수강평 불러오기' }).click();
  await page.waitForFunction(
    () =>
      document.querySelector('textarea[aria-label="수강평 내용"]')?.value ===
      '내용을 수정했습니다.',
  );
  // Detail entry automatically records course_start. Hold that write to exercise NOT_ENROLLED UI.
  await page.route('**/api/catalog/learners/learner05/events', (route) =>
    route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
  );
  await page.getByLabel('체험 학습자').selectOption('learner05');
  await section
    .getByText('강좌 학습을 시작한 뒤 수강평을 작성할 수 있어요.')
    .waitFor();
  assert.equal(
    await text.count(),
    0,
    'Another learner must not have a visible review editor',
  );
  await section.getByLabel('수강평 정렬').selectOption('rating:asc');
  await section.getByRole('list', { name: '수강평 목록' }).waitFor();
  await page.getByLabel('체험 학습자').selectOption('learner01');
  await text.waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await section.screenshot({ path: '/tmp/papers-lms-reviews-mobile.png' });
  await page.unroute('**/api/catalog/learners/learner05/events');
  // Late save response must not overwrite a different learner's composer.
  let release, arrived;
  const waiting = new Promise((r) => {
    arrived = r;
  });
  await page.route(
    `**/api/catalog/learners/learner01/reviews/${track}`,
    async (route) => {
      if (route.request().method() !== 'PUT') return route.continue();
      arrived();
      await new Promise((r) => {
        release = r;
      });
      await route.continue();
    },
  );
  await text.fill('늦게 저장되는 수강평');
  await section.getByRole('button', { name: '수강평 수정 저장' }).click();
  await waiting;
  await page.getByLabel('체험 학습자').selectOption('learner05');
  await section
    .getByRole('heading', { name: '학습자 5님의 수강평', exact: true })
    .waitFor();
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === 'PUT' && r.url().endsWith('/reviews/' + track),
  );
  release();
  await response;
  await section
    .getByRole('heading', { name: '학습자 5님의 수강평', exact: true })
    .waitFor();
  if (await text.count())
    assert.equal(
      await text.inputValue(),
      '',
      'A new learner must not inherit the previous review draft',
    );
  await page.unroute(`**/api/catalog/learners/learner01/reviews/${track}`);
  console.log(
    'PASS: review browser create/edit, same-ID failure retry, aggregates, reload, stale conflict, enrollment restriction, learner/late-response isolation and mobile layout',
  );
}
