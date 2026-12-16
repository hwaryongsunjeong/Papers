import assert from 'node:assert/strict';
export async function checkConsentBrowser({ page, origin, db }) {
  await page.goto(origin + '/courses?mine=1');
  await page.getByLabel('체험 학습자').selectOption('learner05');
  const region = page.getByRole('region', { name: '보호자 동의 설정' });
  const checkbox = region.getByRole('checkbox');
  await checkbox.waitFor();
  const before = await checkbox.isChecked();
  const [r] = await db.query(
    "SELECT version FROM guardian_consent WHERE user_id='learner05'",
  );
  let attempts = 0;
  const requests = [];
  await page.route(
    '**/api/catalog/learners/learner05/consent',
    async (route) => {
      requests.push(route.request().postDataJSON());
      if (!attempts++)
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: '{}',
        });
      else await route.continue();
    },
  );
  await checkbox.setChecked(!before);
  await region
    .getByRole('button', { name: '동의 설정 저장', exact: true })
    .click();
  await region.getByRole('alert').waitFor();
  assert.equal(await checkbox.isChecked(), !before);
  await region.getByRole('button', { name: '동의 저장 다시 시도' }).click();
  await page.waitForFunction(() => {
    const el = document.querySelector('[aria-label="보호자 동의 설정"]');
    return (
      el &&
      !el.querySelector('[role="alert"]') &&
      el.textContent.includes('저장된 상태:')
    );
  });
  await page.unroute('**/api/catalog/learners/learner05/consent');
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1]);
  await page.reload();
  await checkbox.waitFor();
  assert.equal(await checkbox.isChecked(), !before);
  const [saved] = await db.query(
    "SELECT version FROM guardian_consent WHERE user_id='learner05'",
  );
  assert.equal(saved[0].version, r[0].version + 1);
  // An outdated form must not override a newer write.
  await db.query(
    "UPDATE guardian_consent SET version=version+1 WHERE user_id='learner05'",
  );
  await checkbox.setChecked(before);
  await region
    .getByRole('button', { name: '동의 설정 저장', exact: true })
    .click();
  await region.getByRole('button', { name: '최신 동의 정보 불러오기' }).click();
  await region
    .getByRole('button', { name: '동의 설정 저장', exact: true })
    .waitFor();
  assert.equal(await checkbox.isChecked(), !before);
  await page.getByLabel('체험 학습자').selectOption('learner01');
  await region.getByText(/학습자 1 · 보호자 이메일/).waitFor();
  assert.ok(!(await region.innerText()).includes('parent01@example.com'));
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({
    path: '/tmp/papers-lms-consent-mobile.png',
    fullPage: true,
  });
  console.log(
    'PASS: consent browser failure/retry, persistence, stale version reload, learner isolation, email masking, mobile layout',
  );
}
