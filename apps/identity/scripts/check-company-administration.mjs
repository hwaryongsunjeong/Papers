import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { verifyFixture, mailbox } from './email-fixture.mjs';
const origin = 'http://localhost:3960';
class Client {
  jar = new Map();
  csrf = '';
  async request(
    path,
    method = 'GET',
    body,
    status = 200,
    service = 'identity',
  ) {
    const response = await fetch(
      `http://localhost:${service === 'identity' ? 4010 : 4020}/v1` + path,
      {
        method,
        headers: {
          Origin: origin,
          Cookie: [...this.jar].map(([k, v]) => k + '=' + v).join('; '),
          'X-CSRF-Token': this.csrf,
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
    );
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0],
        pos = pair.indexOf('=');
      this.jar.set(pair.slice(0, pos), pair.slice(pos + 1));
    }
    const data = await response.json();
    if (data.csrfToken) this.csrf = data.csrfToken;
    if (status !== null)
      assert.equal(
        response.status,
        status,
        `${method} ${path.replace(/admin-invitations\/[^/]+/, 'admin-invitations/[id]')} ${data.code ?? ''}`,
      );
    return status === null ? { status: response.status, data } : data;
  }
  storage() {
    return {
      cookies: [...this.jar].map(([name, value]) => ({
        name,
        value,
        domain: 'localhost',
        path: '/',
        httpOnly: name === 'pb_session',
        secure: false,
        sameSite: 'Lax',
        expires: -1,
      })),
      origins: [],
    };
  }
}
const suffix = randomUUID().slice(0, 8),
  password = 'Papers!' + randomUUID(),
  owner = new Client();
const ownerEmail = `owner-${suffix}@example.test`,
  adminEmails = [
    `admin-a-${suffix}@example.test`,
    `admin-b-${suffix}@example.test`,
  ];
await owner.request('/auth/me');
const emailVerificationId = await verifyFixture(
  (...args) => owner.request(...args),
  ownerEmail,
);
await owner.request(
  '/auth/register',
  'POST',
  {
    name: '대표 테스트',
    email: ownerEmail,
    password,
    emailVerificationId,
    agreements: { terms: '2026-12-03', privacy: '2026-12-03' },
  },
  201,
);
assert.equal((await owner.request('/auth/me')).companies.length, 0);
const companyBody = {
  name: 'Papers 디자인 팀',
  employeeRange: '6-10',
  requestId: randomUUID(),
};
await owner.request(
  '/companies',
  'POST',
  { ...companyBody, name: 'https://example.test' },
  400,
);
await owner.request(
  '/companies',
  'POST',
  { ...companyBody, name: '회사\n메일' },
  400,
);
const { companyId } = await owner.request(
    '/companies',
    'POST',
    companyBody,
    201,
  ),
  path = '/companies/' + companyId;
assert.equal(
  (await owner.request('/companies', 'POST', companyBody, 201)).companyId,
  companyId,
);
await owner.request(
  '/companies',
  'POST',
  { ...companyBody, requestId: randomUUID() },
  409,
);
assert.equal((await owner.request('/auth/me')).canCreateCompany, false);
console.log(
  'PASS personal signup without company / one company / idempotent creation',
);
await owner.request(path + '/spaces', 'POST', { name: '대표 권한 우회' }, 403);
const batchBody = {
  emails: [...adminEmails, adminEmails[0]],
  requestId: randomUUID(),
};
const batch = await owner.request(
  path + '/admin-invitation-batches',
  'POST',
  batchBody,
  201,
);
assert.equal(batch.results.length, 2);
assert.deepEqual(
  await owner.request(
    path + '/admin-invitation-batches',
    'POST',
    batchBody,
    201,
  ),
  batch,
);
await owner.request(
  path + '/admin-invitation-batches',
  'POST',
  { ...batchBody, emails: [ownerEmail] },
  409,
);
let mails = [];
for (let i = 0; i < 20; i++) {
  try {
    mails = await Promise.all(adminEmails.map(mailbox));
    if (mails.every((m) => m.inviteUrl)) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}
assert.equal(mails.length, 2);
assert.ok(mails.every((m) => m.inviteUrl));
const admins = [new Client(), new Client()];
const secrets = mails.map((m) =>
  new URL(m.inviteUrl).pathname.split('/').at(-1),
);
for (let i = 0; i < 2; i++) {
  await admins[i].request('/auth/me');
  assert.equal(
    (await admins[i].request('/admin-invitations/' + secrets[i])).state,
    'pending',
  );
  assert.equal(
    (await admins[i].request('/admin-invitations/' + secrets[i])).state,
    'pending',
  );
  await admins[i].request(
    '/admin-invitations/' + secrets[i] + '/accept',
    'POST',
    {
      password,
      passwordConfirmation: password,
      agreements: { terms: '2026-12-03', privacy: '2026-12-03' },
    },
    201,
  );
  await admins[i].request(
    '/admin-invitations/' + secrets[i] + '/accept',
    'POST',
    {},
    410,
  );
}
const admin = admins[0],
  other = admins[1],
  adminId = (await admin.request('/auth/me')).user.id;
await admin.request(path + '/administrators', 'GET', undefined, 403);
await admin.request(
  path + '/admin-invitation-batches',
  'POST',
  { emails: ['bad@example.test'], requestId: randomUUID() },
  403,
);
await admin.request(
  path + '/invites',
  'POST',
  { email: 'bad@example.test', role: 'admin' },
  403,
);
await admin.request(
  path + '/members/' + adminId,
  'PATCH',
  { role: 'executive' },
  409,
);
console.log(
  'PASS batch deduplication / delivery / single-use acceptance / owner-only administrator controls',
);
const first = await admin.request(
  path + '/spaces',
  'POST',
  { name: '프로덕트', color: '#DDD0BA' },
  201,
);
const second = await admin.request(
  path + '/spaces',
  'POST',
  { name: '디자인', color: '#CDDCE7' },
  201,
);
await admin.request(
  '/spaces/' + first.id + '/documents',
  'POST',
  { title: 'OFF 거부' },
  403,
  'document',
);
let person = (await owner.request(path + '/administrators')).items.find(
  (p) => p.id === adminId,
);
await owner.request(
  path + '/administrators/' + adminId + '/employee-access',
  'PATCH',
  {
    enabled: true,
    role: 'leader',
    spaceIds: [first.id],
    version: person.version,
  },
  400,
);
await owner.request(
  path + '/administrators/' + adminId + '/employee-access',
  'PATCH',
  {
    enabled: false,
    version: person.version + 1,
  },
  409,
);
await owner.request(
  path + '/administrators/' + adminId + '/employee-access',
  'PATCH',
  {
    enabled: true,
    role: 'member',
    spaceIds: [first.id],
    version: person.version,
  },
);
const doc = await admin.request(
  '/spaces/' + first.id + '/documents',
  'POST',
  { title: '관리자 겸임 문서' },
  201,
  'document',
);
const beforeSpaces = (await admin.request(path + '/spaces')).items.length;
for (const actor of [admin, other]) {
  for (const userId of [
    adminId,
    (await other.request('/auth/me')).user.id,
    (await owner.request('/auth/me')).user.id,
  ])
    await actor.request(
      path + '/spaces',
      'POST',
      { name: '배정 우회 거부', memberIds: [userId] },
      403,
    );
}
assert.equal(
  (await admin.request(path + '/spaces')).items.length,
  beforeSpaces,
  'rejected assignment rolls back space',
);
console.log(
  'PASS ON/OFF administrators cannot assign administrators or owner during space creation',
);
await admin.request(
  '/spaces/' + second.id + '/documents',
  'POST',
  { title: '미배정 거부' },
  403,
  'document',
);
person = (await owner.request(path + '/administrators')).items.find(
  (p) => p.id === adminId,
);
await admin.request(
  path + '/administrators/' + adminId + '/employee-access',
  'PATCH',
  {
    enabled: true,
    role: 'leader',
    spaceIds: [first.id],
    version: person.version,
  },
  403,
);
await owner.request(
  path + '/administrators/' + adminId + '/employee-access',
  'PATCH',
  { enabled: false, version: person.version },
);
await admin.request(
  '/spaces/' + first.id + '/documents/' + doc.id,
  'GET',
  undefined,
  404,
  'document',
);
await admin.request(path + '/employee-management');
console.log(
  'PASS employee ON scoped documents / OFF denies authored document / management remains',
);
const memberEmail = `member-${suffix}@example.test`;
const invitation = await admin.request(
  path + '/invites',
  'POST',
  {
    email: memberEmail,
    role: 'member',
    spaceIds: [first.id],
  },
  201,
);
const employee = new Client();
await employee.request('/auth/me');
await employee.request(
  '/invites/' + invitation.token + '/accept',
  'POST',
  { email: memberEmail, name: '김디자인', password },
  201,
);
const employeeId = (await employee.request('/auth/me')).user.id;
let roster = await admin.request(path + '/employee-management'),
  person2 = roster.items.find((p) => p.id === employeeId);
assert.equal(roster.teams.length, 0);
await admin.request(path + '/employees/' + employeeId, 'PATCH', {
  role: 'leader',
  teamName: '제품팀',
  version: person2.version,
});
roster = await admin.request(path + '/employee-management');
assert.equal(roster.teams.length, 1);
person2 = (await admin.request(path + '/employee-management')).items.find(
  (p) => p.id === employeeId,
);
const move = {
  fromSpaceId: first.id,
  toSpaceId: second.id,
  requestId: randomUUID(),
  version: person2.version,
};
await admin.request(
  path + '/employees/' + employeeId + '/space-transfers',
  'POST',
  move,
  201,
);
await admin.request(
  path + '/employees/' + employeeId + '/space-transfers',
  'POST',
  move,
  201,
);
const assigned = (await employee.request('/auth/me')).spaces;
assert.deepEqual(
  assigned.map((s) => s.id),
  [second.id],
);
assert.equal(assigned[0].role, 'leader');
await employee.request(path + '/employee-management', 'GET', undefined, 403);
await admin.request(
  path + '/employees/' + adminId,
  'PATCH',
  { role: 'leader', teamId: roster.teams[0].id, version: person.version },
  403,
);
console.log(
  'PASS employee role / atomic movement / idempotent retry / self-escalation blocked',
);
const employeeDoc = await employee.request(
  '/spaces/' + second.id + '/documents',
  'POST',
  { title: '접근 회수 검사' },
  201,
  'document',
);
person2 = (await admin.request(path + '/employee-management')).items.find(
  (p) => p.id === employeeId,
);
await admin.request(path + '/employees/' + employeeId, 'PATCH', {
  status: 'disabled',
  version: person2.version,
});
await employee.request(path + '/members', 'GET', undefined, 404);
await employee.request(
  '/spaces/' + second.id + '/documents/' + employeeDoc.id,
  'GET',
  undefined,
  404,
  'document',
);
assert.equal((await employee.request('/auth/me')).spaces.length, 0);
await admin.request(
  path + '/employees/' + employeeId,
  'PATCH',
  { status: 'active', version: person2.version },
  409,
);
person2 = (await admin.request(path + '/employee-management')).items.find(
  (p) => p.id === employeeId,
);
await admin.request(path + '/employees/' + employeeId, 'PATCH', {
  status: 'active',
  version: person2.version,
});
await employee.request(
  '/spaces/' + second.id + '/documents/' + employeeDoc.id,
  'GET',
  undefined,
  200,
  'document',
);
console.log(
  'PASS employee disable revokes company/document access / version guard / reactivation',
);
// Existing personal account accepts with its authenticated session; password untouched.
const existingBatch = await owner.request(
  path + '/admin-invitation-batches',
  'POST',
  { emails: [memberEmail], requestId: randomUUID() },
  201,
);
let existingMail;
for (let i = 0; i < 20; i++) {
  existingMail = await mailbox(memberEmail).catch(() => null);
  if (existingMail?.inviteUrl) break;
  await new Promise((r) => setTimeout(r, 500));
}
const existingSecret = new URL(existingMail.inviteUrl).pathname
  .split('/')
  .at(-1);
const anonymous = new Client();
await anonymous.request('/auth/me');
assert.equal(
  (await anonymous.request('/admin-invitations/' + existingSecret))
    .existingAccount,
  true,
);
await anonymous.request(
  '/admin-invitations/' + existingSecret + '/accept',
  'POST',
  {
    password: 'DoNotOverwrite!123',
    passwordConfirmation: 'DoNotOverwrite!123',
    agreements: { terms: '2026-12-03', privacy: '2026-12-03' },
  },
  401,
);
await employee.request(
  '/admin-invitations/' + existingSecret + '/accept',
  'POST',
  {},
  201,
);
await anonymous.request(
  '/auth/login',
  'POST',
  { email: memberEmail, password },
  201,
);
assert.equal((await anonymous.request('/auth/me')).companies[0].role, 'admin');
assert.ok(existingBatch.batchId);
console.log('PASS existing-email invitation preserves original password');
person = (await owner.request(path + '/administrators')).items.find(
  (p) => p.id === adminId,
);
await owner.request(path + '/administrators/' + adminId + '/status', 'PATCH', {
  status: 'disabled',
  version: person.version,
});
await admin.request(path + '/employee-management', 'GET', undefined, 404);
person = (await owner.request(path + '/administrators')).items.find(
  (p) => p.id === adminId,
);
await owner.request(path + '/administrators/' + adminId + '/status', 'PATCH', {
  status: 'active',
  version: person.version,
});
await admin.request(path + '/employee-management');
console.log(
  'PASS stale permission version / team validation / disabled company access and restoration',
);
const pendingEmail = `pending-${suffix}@example.test`;
const pendingBatch = await owner.request(
  path + '/admin-invitation-batches',
  'POST',
  {
    emails: [pendingEmail],
    requestId: randomUUID(),
  },
  201,
);
let pendingMail;
for (let i = 0; i < 20; i++) {
  pendingMail = await mailbox(pendingEmail).catch(() => null);
  if (pendingMail?.inviteUrl) break;
  await new Promise((r) => setTimeout(r, 500));
}
assert.ok(pendingMail?.inviteUrl);
const oldSecret = new URL(pendingMail.inviteUrl).pathname.split('/').at(-1);
const resendId = randomUUID();
const oldInvite = pendingBatch.results[0].id;
await owner.request(
  path + '/admin-invitations/' + oldInvite + '/resend',
  'POST',
  { requestId: resendId },
  429,
);
assert.equal(
  (await owner.request('/admin-invitations/' + oldSecret)).state,
  'pending',
);
console.log(
  'PASS resend cooldown preserves original invitation; waiting for real 60-second window',
);
await new Promise((r) => setTimeout(r, 60500));
await owner.request(
  path + '/admin-invitations/' + oldInvite + '/resend',
  'POST',
  { requestId: resendId },
  201,
);
await owner.request(
  path + '/admin-invitations/' + oldInvite + '/resend',
  'POST',
  { requestId: resendId },
  201,
);
assert.equal(
  (await owner.request('/admin-invitations/' + oldSecret)).state,
  'revoked',
);
const remaining = (
  await owner.request(path + '/administrators')
).invites.filter((i) => i.email === pendingEmail);
assert.equal(
  remaining.length,
  1,
  'resend retry must not create a second active invitation',
);
await owner.request(path + '/admin-invitations/' + remaining[0].id, 'DELETE');
assert.equal(
  (await owner.request(path + '/administrators')).invites.filter(
    (i) => i.email === pendingEmail,
  ).length,
  0,
);
console.log(
  'PASS explicit resend / old link revoked / idempotent resend / invitation cancellation',
);
await writeFile(
  '/tmp/pb-owner-ui-fixture.json',
  JSON.stringify({
    companyId,
    first: first.id,
    second: second.id,
    owner: owner.storage(),
    admin: admin.storage(),
    other: other.storage(),
    ownerEmail,
    adminEmails,
    adminId,
  }),
  { mode: 0o600 },
);
console.log(
  'PASS fixture saved for browser inspection (synthetic accounts only)',
);
