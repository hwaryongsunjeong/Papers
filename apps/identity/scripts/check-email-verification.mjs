import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mailbox } from './email-fixture.mjs';
const base = 'http://localhost:4010/v1';
class Client {
  jar = new Map();
  csrf = '';
  async request(path, body, status = 200) {
    const r = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Origin: 'http://localhost:3960',
        Cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '),
        'Content-Type': 'application/json',
        'X-CSRF-Token': this.csrf,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const c of r.headers.getSetCookie()) {
      const p = c.split(';')[0],
        i = p.indexOf('=');
      this.jar.set(p.slice(0, i), p.slice(i + 1));
    }
    const data = await r.json();
    if (data.csrfToken) this.csrf = data.csrfToken;
    assert.equal(
      r.status,
      status,
      `${path}: ${data.code ?? 'unexpected status'}`,
    );
    return data;
  }
}
const a = new Client(),
  b = new Client();
await a.request('/auth/me');
await b.request('/auth/me');
assert.equal((await a.request('/auth/signup/email/status')).state, 'none');
const email = `email-check-${randomUUID()}@example.test`,
  password = 'Pb!' + randomUUID();
const payload = {
  email,
  password,
  name: '인증 검사',
  companyName: '인증 검사 회사',
};
await a.request('/auth/signup', payload, 400);
const sent = await a.request('/auth/signup/email/request', { email }, 202);
assert.equal(sent.state, 'pending');
assert.equal(sent.code, undefined);
assert.equal(sent.code_hash, undefined);
await a.request('/auth/signup/email/request', { email }, 429);
const mail = await mailbox(email);
await a.request(
  '/auth/signup',
  { ...payload, emailVerificationId: sent.challengeId },
  410,
);
await b.request(
  '/auth/signup/email/verify',
  { challengeId: sent.challengeId, code: mail.code },
  410,
);
const wrong = mail.code === '000000' ? '111111' : '000000';
await a.request(
  '/auth/signup/email/verify',
  { challengeId: sent.challengeId, code: wrong },
  400,
);
const verified = await a.request('/auth/signup/email/verify', {
  challengeId: sent.challengeId,
  code: mail.code,
});
assert.equal(verified.state, 'verified');
await a.request(
  '/auth/signup',
  {
    ...payload,
    email: 'changed-' + email,
    emailVerificationId: sent.challengeId,
  },
  410,
);
assert.equal((await a.request('/auth/signup/email/status')).state, 'verified');
const created = await a.request(
  '/auth/signup',
  { ...payload, emailVerificationId: sent.challengeId },
  201,
);
assert.ok(created.companyId);
assert.equal((await a.request('/auth/me')).companies[0].role, 'executive');
await a.request(
  '/auth/signup',
  { ...payload, emailVerificationId: sent.challengeId },
  410,
);
await b.request('/auth/signup/email/request', { email }, 409);
assert.equal((await a.request('/auth/signup/email/status')).state, 'consumed');
console.log(
  'PASS duplicate check, missing/pending/tampered/cross-browser proofs, cooldown, wrong code, verified signup, single consumption, executive role',
);
const limitedEmail = `attempts-${randomUUID()}@example.test`;
const next = await b.request(
  '/auth/signup/email/request',
  { email: limitedEmail },
  202,
);
const nextMail = await mailbox(limitedEmail);
const bad = nextMail.code === '000000' ? '111111' : '000000';
for (let i = 0; i < 5; i++)
  await b.request(
    '/auth/signup/email/verify',
    { challengeId: next.challengeId, code: bad },
    400,
  );
await b.request(
  '/auth/signup/email/verify',
  { challengeId: next.challengeId, code: nextMail.code },
  429,
);
console.log(
  'PASS incorrect attempts are committed and correct code cannot bypass the five-attempt limit',
);
