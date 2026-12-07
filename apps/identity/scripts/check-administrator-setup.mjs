import { verifyFixture } from './email-fixture.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = 'http://localhost:4010/v1',
  origin = 'http://localhost:3960';
class Client {
  jar = new Map();
  csrf = '';
  async request(path, method = 'GET', body, status = 200) {
    if (path === '/auth/signup' && status === 201 && !body.emailVerificationId)
      body = {
        ...body,
        emailVerificationId: await verifyFixture(
          async (p, m, b, s) => (await this.request(p, m, b, s)).data,
          body.email,
        ),
      };
    const r = await fetch(base + path, {
      method,
      headers: {
        Origin: origin,
        Cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '),
        'X-CSRF-Token': this.csrf,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const value of r.headers.getSetCookie()) {
      const pair = value.split(';')[0],
        i = pair.indexOf('=');
      this.jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    const data = await r.json();
    if (data.csrfToken) this.csrf = data.csrfToken;
    if (status !== null)
      assert.equal(
        r.status,
        status,
        method + ' ' + path.replace(/invites\/[^/]+/, 'invites/[token]'),
      );
    return { status: r.status, data };
  }
}
const suffix = randomUUID(),
  password = 'Pb!' + randomUUID();
const founder = new Client();
await founder.request('/auth/me');
const registration = await founder.request(
  '/auth/signup',
  'POST',
  {
    email: `founder-${suffix}@example.test`,
    password,
    name: '최초 임원',
    companyName: '권한 v1.3 검사',
  },
  201,
);
const company = registration.data.companyId,
  path = `/companies/${company}`,
  me = (await founder.request('/auth/me')).data;
assert.equal(me.companies[0].role, 'executive');
assert.deepEqual((await founder.request(path + '/administrator-setup')).data, {
  state: 'required',
  canInvite: true,
});
await founder.request(
  path + '/spaces',
  'POST',
  { name: '허용되지 않는 생성' },
  403,
);
await founder.request(
  path + '/invites',
  'POST',
  { email: `member-${suffix}@example.test`, role: 'member' },
  403,
);
await founder.request(
  path + '/invites',
  'POST',
  { email: me.user.email, role: 'admin' },
  409,
);
console.log('PASS founder executive / limited bootstrap authority');
const email = `admin-${suffix}@example.test`;
const concurrent = await Promise.all(
  [1, 2].map(() =>
    founder.request(path + '/invites', 'POST', { email, role: 'admin' }, null),
  ),
);
assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
const old = concurrent.find((r) => r.status === 201).data;
assert.equal(
  (await founder.request(path + '/administrator-setup')).data.state,
  'invited',
);
const current = (
  await founder.request(
    path + '/invites',
    'POST',
    { email, role: 'admin', replacePending: true },
    201,
  )
).data;
const admin = new Client();
await admin.request('/auth/me');
await admin.request(
  '/invites/' + old.token + '/accept',
  'POST',
  { email, password, name: '관리자' },
  404,
);
await admin.request(
  '/invites/' + current.token + '/accept',
  'POST',
  { email: `wrong-${suffix}@example.test`, password, name: '관리자' },
  404,
);
console.log(
  'PASS concurrent invitation serialization / explicit replacement invalidates old link',
);
const other = new Client();
await other.request('/auth/me');
const accepted = await Promise.all(
  [admin, other].map((c) =>
    c.request(
      '/invites/' + current.token + '/accept',
      'POST',
      { email, password, name: '관리자' },
      null,
    ),
  ),
);
assert.deepEqual(accepted.map((r) => r.status).sort(), [201, 404]);
const manager = accepted[0].status === 201 ? admin : other;
assert.equal(
  (await manager.request('/auth/me')).data.companies[0].role,
  'admin',
);
assert.equal(
  (await founder.request('/auth/me')).data.companies[0].role,
  'executive',
);
assert.deepEqual((await founder.request(path + '/administrator-setup')).data, {
  state: 'complete',
  canInvite: false,
});
await founder.request(
  path + '/invites',
  'POST',
  { email: `again-${suffix}@example.test`, role: 'admin' },
  403,
);
await founder.request(
  path + '/members/' + me.user.id,
  'PATCH',
  { role: 'admin' },
  403,
);
await manager.request(
  path + '/spaces',
  'POST',
  { name: '관리자 생성', memberIds: [me.user.id] },
  201,
);
await manager.request(
  path + '/invites',
  'POST',
  { email: `additional-${suffix}@example.test`, role: 'admin' },
  201,
);
console.log(
  'PASS single-use acceptance / founder stays executive / later administration isolated',
);
const stranger = new Client();
await stranger.request('/auth/me');
await stranger.request(
  '/auth/signup',
  'POST',
  {
    email: `stranger-${suffix}@example.test`,
    password,
    name: '다른 임원',
    companyName: '다른 회사',
  },
  201,
);
await stranger.request(path + '/administrator-setup', 'GET', undefined, 404);
await stranger.request(
  path + '/invites',
  'POST',
  { email: `outsider-${suffix}@example.test`, role: 'admin' },
  404,
);
console.log('PASS company scope and administrator invitation privacy');
