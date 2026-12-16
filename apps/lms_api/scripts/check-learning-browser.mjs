import assert from 'node:assert/strict';
export async function checkLearningBrowser({ page, origin, db }) {
  const [quizzes] = await db.query(
    "SELECT content_id,track_id FROM content WHERE content_type='quiz' ORDER BY content_id LIMIT 1",
  );
  const quiz = quizzes[0];
  await page.goto(origin + '/courses');
  await page.getByLabel('체험 학습자').selectOption('learner04');
  await page.goto(
    origin + `/courses/${quiz.track_id}/quizzes/${quiz.content_id}`,
  );
  await page.getByRole('radiogroup').waitFor();
  let failures = 0;
  await page.route(
    '**/api/catalog/learners/*/quiz-submissions',
    async (route) => {
      if (!failures++) {
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: '{}',
        });
      } else await route.continue();
    },
  );
  for (let i = 0; i < 5; i++) {
    await page.getByRole('radio').first().click();
    if (i < 4)
      await page.getByRole('button', { name: '다음', exact: true }).click();
  }
  await page.getByRole('button', { name: '제출하고 채점하기' }).click();
  await page
    .getByRole('alert')
    .filter({ hasText: '선택한 답은 유지' })
    .waitFor();
  const submitted = page.waitForResponse((r) =>
    r.url().endsWith('/quiz-submissions'),
  );
  await page.getByRole('button', { name: '제출하고 채점하기' }).click();
  const response = await submitted;
  assert.equal(response.status(), 200, await response.text());
  await page.getByText('채점 완료', { exact: true }).waitFor();
  await page.unroute('**/api/catalog/learners/*/quiz-submissions');
  const [attempts] = await db.query(
    "SELECT COUNT(*) AS n FROM learning_log WHERE user_id='learner04' AND event_name='quiz_submit'",
  );
  assert.equal(attempts[0].n, 1);
  await page.reload();
  await page.getByRole('radiogroup').waitFor();
  assert.equal(await page.getByText('채점 완료', { exact: true }).count(), 0);
  const [videos] = await db.query(
    "SELECT content_id,track_id FROM content WHERE content_type='video' AND track_id=? ORDER BY content_id LIMIT 1",
    [quiz.track_id],
  );
  const video = videos[0];
  await db.query('UPDATE content SET duration_sec=10 WHERE content_id=?', [
    video.content_id,
  ]);
  await page.goto(
    origin + `/courses/${video.track_id}/videos/${video.content_id}`,
  );
  await page.getByRole('button', { name: '재생', exact: true }).first().click();
  await page
    .getByText('학습 완료', { exact: true })
    .waitFor({ timeout: 30000 });
  await page.reload();
  await page.getByText('학습 완료', { exact: true }).waitFor();
  await page.getByLabel('체험 학습자').selectOption('learner03');
  await page
    .getByRole('button', { name: '재생', exact: true })
    .first()
    .waitFor();
  assert.equal(await page.getByText('학습 완료', { exact: true }).count(), 0);
  assert.equal(await page.getByLabel('재생 위치').inputValue(), '0');
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  console.log(
    'PASS: browser quiz failure/retry once, server grading, video completion/reload, learner switch isolation and mobile overflow',
  );
}
