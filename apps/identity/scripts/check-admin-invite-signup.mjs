// Local services only: invitation signup → home notification → acceptance.
// Unique fixture accounts; credentials and invitation secrets stay in memory.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mailbox, verifyFixture } from './email-fixture.mjs';

const origin = process.env.PB_UI_URL ?? 'http://localhost:3960';
class Client {
  jar = new Map();
  csrf = '';
  async request(path, method = 'GET', body, status = 200) {
    const response = await fetch('http://localhost:4010/v1' + path, {
      method,
      headers: {
        Origin: origin,
        Cookie: [...this.jar].map(([k, v]) => k + '=' + v).join('; '),
        'X-CSRF-Token': this.csrf,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0],
        pos = pair.indexOf('=');
      this.jar.set(pair.slice(0, pos), pair.slice(pos + 1));
    }
    const data = await response.json();
    if (data.csrfToken) this.csrf = data.csrfToken;
    assert.equal(
      response.status,
      status,
      `${method} ${path.replace(/admin-invitations\/[^/]+/, 'admin-invitations/[x]')} ${data.code ?? ''}`,
    );
    return data;
  }
}
// Fixture-only state changes that no public API offers (legacy/expired rows).
function sql(statement) {
  const result = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      'papers-local-mysql',
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --protocol=socket -uroot identity',
    ],
    { input: statement, encoding: 'utf8' },
  );
  assert.equal(result.status, 0, 'local fixture SQL failed');
}

const suffix = randomUUID().slice(0, 8),
  password = 'Papers!' + randomUUID(),
  agreements = { terms: '2026-12-03', privacy: '2026-12-03' };
const address = (label) => `${label}-${suffix}@example.test`;
async function register(label, name) {
  const client = new Client();
  await client.request('/auth/me');
  const emailVerificationId = await verifyFixture(
    (...args) => client.request(...args),
    address(label),
  );
  await client.request(
    '/auth/register',
    'POST',
    { name, email: address(label), password, emailVerificationId, agreements },
    201,
  );
  return client;
}

const owner = await register('owner', '대표');
const existing = await register('existing', '기존 사용자');
const legacy = await register('legacy', '미인증 사용자');
const { companyId } = await owner.request(
  '/companies',
  'POST',
  { name: '초대 확인 팀', employeeRange: '6-10', requestId: randomUUID() },
  201,
);
const labels = ['newbie', 'existing', 'legacy', 'revoked', 'expired'];
const batch = await owner.request(
  `/companies/${companyId}/admin-invitation-batches`,
  'POST',
  { emails: labels.map(address), requestId: randomUUID() },
  201,
);
const inviteId = (label) =>
  batch.results.find((r) => r.email === address(label)).id;
const secrets = {};
for (const label of labels) {
  for (let i = 0; i < 60 && !secrets[label]; i++) {
    const mail = await mailbox(address(label)).catch(() => null);
    if (mail?.inviteUrl) secrets[label] = mail.inviteUrl.split('/').pop();
    else await new Promise((r) => setTimeout(r, 500));
  }
  assert.ok(secrets[label], 'invitation mail was not delivered: ' + label);
}

const newbie = new Client();
await newbie.request('/auth/me');
const signup = {
  name: '홍관리',
  email: address('newbie'),
  password,
  agreements,
  adminInvitationToken: secrets.newbie,
};
await newbie.request(
  '/auth/register',
  'POST',
  { ...signup, email: address('intruder') },
  410,
);
await newbie.request(
  '/auth/register',
  'POST',
  { ...signup, emailVerificationId: randomUUID() },
  400,
);
const { adminInvitationToken: _, ...unproved } = signup;
await newbie.request('/auth/register', 'POST', unproved, 400);
await newbie.request('/auth/register', 'POST', signup, 201);
let me = await newbie.request('/auth/me');
assert.equal(me.user.name, '홍관리', 'the entered name is kept');
assert.equal(me.companies.length, 0, 'signup alone must not join the company');
assert.equal(
  (await newbie.request('/admin-invitations/' + secrets.newbie)).state,
  'pending',
);
console.log('PASS invitation signup keeps the name and does not join yet');

const anonymous = new Client();
await anonymous.request('/auth/me');
await anonymous.request('/auth/invitations', 'GET', undefined, 401);
let pending = (await newbie.request('/auth/invitations')).invitations;
assert.deepEqual(
  pending.map((i) => [i.id, i.companyId, i.company]),
  [[inviteId('newbie'), companyId, '초대 확인 팀']],
);
assert.ok(pending[0].expiresAt);
assert.ok(!JSON.stringify(pending).includes(secrets.newbie));
assert.deepEqual((await owner.request('/auth/invitations')).invitations, []);
const acceptPath = (label) => `/auth/invitations/${inviteId(label)}/accept`;
await existing.request(acceptPath('newbie'), 'POST', {}, 410);
assert.equal(
  (await newbie.request(acceptPath('newbie'), 'POST', {})).companyId,
  companyId,
);
me = await newbie.request('/auth/me');
assert.equal(me.companies[0].id, companyId);
assert.equal(me.companies[0].role, 'admin');
assert.deepEqual((await newbie.request('/auth/invitations')).invitations, []);
await newbie.request(acceptPath('newbie'), 'POST', {}, 410);
const late = new Client();
await late.request('/auth/me');
await late.request('/auth/register', 'POST', signup, 410);
console.log(
  'PASS notification lists only my invitation and accepts it exactly once',
);

assert.equal(
  (await existing.request('/auth/invitations')).invitations.length,
  1,
);
console.log('PASS existing verified account sees its invitation');

// Twenty more companies invite the same address: none may become unreachable.
const extra = `extra-${suffix}`;
const founder = (await owner.request('/auth/me')).user.id;
const fixtures = Array.from({ length: 20 }, () => ({
  company: randomUUID(),
  batch: randomUUID(),
  invite: randomUUID(),
}));
try {
  sql(
    fixtures
      .map(
        (f, i) =>
          `INSERT INTO companies(id,name,founder_user_id,policy_version) VALUES ('${f.company}','${extra}-${i}','${founder}',2);` +
          `INSERT INTO admin_invite_batches(id,company_id,owner_user_id,request_id,request_hash) VALUES ('${f.batch}','${f.company}','${founder}','${randomUUID()}',SHA2('${f.batch}',256));` +
          `INSERT INTO admin_invitations(id,batch_id,company_id,email,token_hash,expires_at,delivery_status) VALUES ('${f.invite}','${f.batch}','${f.company}','${address('existing')}',SHA2('${f.invite}',256),DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 1 DAY),'local');`,
      )
      .join('\n'),
  );
  assert.equal(
    (await existing.request('/auth/invitations')).invitations.length,
    21,
    'every pending invitation must stay reachable',
  );
} finally {
  const ids = (key) => fixtures.map((f) => `'${f[key]}'`).join(',');
  sql(
    `DELETE FROM admin_invitations WHERE id IN (${ids('invite')});DELETE FROM admin_invite_batches WHERE id IN (${ids('batch')});DELETE FROM companies WHERE id IN (${ids('company')});`,
  );
}
console.log('PASS more than twenty pending invitations are all listed');

sql(
  `UPDATE users SET email_verified_at=NULL WHERE email='${address('legacy')}';`,
);
assert.deepEqual((await legacy.request('/auth/invitations')).invitations, []);
await legacy.request(acceptPath('legacy'), 'POST', {}, 403);
await existing.request(
  `/admin-invitations/${secrets.legacy}/claim`,
  'POST',
  {},
  403,
);
await legacy.request(`/admin-invitations/${secrets.legacy}/claim`, 'POST', {});
assert.equal((await legacy.request('/auth/invitations')).invitations.length, 1);
console.log('PASS unverified account needs the mailed link before listing');

await owner.request(
  `/companies/${companyId}/admin-invitations/${inviteId('revoked')}`,
  'DELETE',
);
sql(
  `UPDATE admin_invitations SET expires_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 MINUTE) WHERE id='${inviteId('expired')}';`,
);
for (const label of ['revoked', 'expired']) {
  const client = new Client();
  await client.request('/auth/me');
  await client.request(
    '/auth/register',
    'POST',
    {
      ...signup,
      email: address(label),
      adminInvitationToken: secrets[label],
    },
    410,
  );
  const account = await register(label, label);
  assert.deepEqual(
    (await account.request('/auth/invitations')).invitations,
    [],
  );
  await account.request(acceptPath(label), 'POST', {}, 410);
}
console.log('PASS revoked and expired invitations cannot be used');
