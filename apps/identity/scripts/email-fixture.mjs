// Test fixture helper: completes the same public OTP APIs as a real signup.
// Works only with the explicitly enabled loopback development mailbox.
import assert from 'node:assert/strict';
export async function mailbox(email) {
  const response = await fetch(
    'http://127.0.0.1:4030/messages?email=' + encodeURIComponent(email),
  );
  assert.equal(response.status, 200, 'local mailbox unavailable');
  const messages = await response.json();
  const message = messages.at(-1);
  assert.ok(message, 'verification mail must have been delivered');
  return message;
}
export async function verifyFixture(request, email) {
  const sent = await request(
    '/auth/signup/email/request',
    'POST',
    { email },
    202,
  );
  const mail = await mailbox(email);
  assert.equal(mail.challengeId, sent.challengeId);
  const verified = await request(
    '/auth/signup/email/verify',
    'POST',
    { challengeId: sent.challengeId, code: mail.code },
    200,
  );
  assert.equal(verified.state, 'verified');
  return verified.challengeId;
}
export async function verifyInPage(page) {
  const email = (await page.locator('[name=email]').inputValue())
    .trim()
    .toLowerCase();
  const response = page.waitForResponse(
    (r) =>
      r.url().endsWith('/auth/signup/email/request') &&
      r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: '인증하기', exact: true }).click();
  assert.equal((await response).status(), 202);
  await page.waitForURL('**/verify-email');
  const mail = await mailbox(email);
  await page.getByLabel('인증번호 1번째 자리', { exact: true }).fill(mail.code);
  await page.waitForURL('**/signup');
  await page.getByRole('button', { name: '인증완료', exact: true }).waitFor();
}
