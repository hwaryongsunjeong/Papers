import { verifyFixture } from '../../identity/scripts/email-fixture.mjs';
/** Runs only against the isolated local services. Creates uniquely named test fixtures. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const origin = 'http://localhost:3960';
const services = {
  identity: 'http://localhost:4010',
  document: 'http://localhost:4020',
};
const suffix = randomUUID();
const password = `Pb!${randomUUID()}7`;
const nextPassword = `Pb!${randomUUID()}8`;
let checks = 0;
function check(label, action) {
  return Promise.resolve()
    .then(action)
    .then(() => {
      checks++;
      console.log(`PASS ${label}`);
    });
}
class Browser {
  jar = new Map();
  csrf = '';
  userId = '';
  async request(
    service,
    path,
    { method = 'GET', body, status = 200, headers = {} } = {},
  ) {
    if (
      service === 'identity' &&
      path === '/auth/signup' &&
      status === 201 &&
      !body.emailVerificationId
    )
      body = {
        ...body,
        emailVerificationId: await verifyFixture(
          (p, m, b, s) =>
            this.request('identity', p, { method: m, body: b, status: s }),
          body.email,
        ),
      };
    const response = await fetch(services[service] + '/v1' + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        Origin: origin,
        Cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '),
        ...(method !== 'GET' ? { 'X-CSRF-Token': this.csrf } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    for (const item of response.headers.getSetCookie()) {
      const pair = item.split(';')[0],
        at = pair.indexOf('=');
      this.jar.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const data = await response.json();
    // Do not print response bodies: auth responses contain credentials/tokens.
    assert.equal(
      response.status,
      status,
      `${method} ${path.replace(/invites\/[^/]+/, 'invites/[token]')}: ${data.code ?? 'unexpected status'}`,
    );
    if (data.csrfToken) this.csrf = data.csrfToken;
    if (data.user?.id) this.userId = data.user.id;
    return data;
  }
  me() {
    return this.request('identity', '/auth/me');
  }
}
const founder = new Browser();
const admin = new Browser();
const adminEmail = `api-admin-${suffix}@example.com`;
await founder.me();
const registration = await founder.request('identity', '/auth/signup', {
  method: 'POST',
  status: 201,
  body: {
    email: `api-founder-${suffix}@example.com`,
    password,
    name: 'API 검사 관리자',
    companyName: `API 검사 ${suffix}`,
  },
});
const company = registration.companyId;
const bootstrap = await founder.request(
  'identity',
  `/companies/${company}/invites`,
  { method: 'POST', status: 201, body: { email: adminEmail, role: 'admin' } },
);
await admin.me();
await admin.request('identity', `/invites/${bootstrap.token}/accept`, {
  method: 'POST',
  status: 201,
  body: { email: adminEmail, password, name: 'API 검사 관리자' },
});
await admin.me();
const spaceName = `검사 ${suffix.slice(0, 8)}`;
const space = await admin.request('identity', `/companies/${company}/spaces`, {
  method: 'POST',
  status: 201,
  body: { name: spaceName },
});
const spacePath = `/spaces/${space.id}`;
const anon = new Browser();
await anon.me();
await check('anonymous profile / CSRF / Origin rejection', async () => {
  await anon.request('identity', '/account/profile', { status: 401 });
  await admin.request('identity', '/account/profile', {
    method: 'PATCH',
    body: { job: 'QA' },
    status: 403,
    headers: { 'X-CSRF-Token': '' },
  });
  await admin.request('identity', '/account/profile', {
    method: 'PATCH',
    body: { job: 'QA' },
    status: 403,
    headers: { Origin: 'https://untrusted.example' },
  });
});
await check('partial profile updates preserve other fields', async () => {
  await admin.request('identity', '/account/profile', {
    method: 'PATCH',
    body: { job: 'QA', notifications: { comments: false } },
  });
  const profile = await admin.request('identity', '/account/profile', {
    method: 'PATCH',
    body: { bio: '통합 검사' },
  });
  assert.equal(profile.job, 'QA');
  assert.equal(profile.notifications.comments, false);
  assert.equal(profile.notifications.reportArrival, true);
  await admin.request('identity', '/account/profile', {
    method: 'PATCH',
    body: { unknown: 'field' },
    status: 400,
  });
});
await check('password change invalidates other sessions only', async () => {
  const second = new Browser();
  await second.me();
  await second.request('identity', '/auth/login', {
    method: 'POST',
    status: 201,
    body: { email: adminEmail, password },
  });
  await admin.request('identity', '/account/password', {
    method: 'POST',
    status: 400,
    body: { currentPassword: 'wrong', newPassword: nextPassword },
  });
  await admin.request('identity', '/account/password', {
    method: 'POST',
    status: 201,
    body: { currentPassword: password, newPassword: nextPassword },
  });
  assert.equal((await second.me()).user, null);
  assert.equal((await admin.me()).user.id, admin.userId);
});
async function join(role, label) {
  const email = `api-${label}-${suffix}@example.com`;
  const invite = await admin.request(
    'identity',
    `/companies/${company}/invites`,
    {
      method: 'POST',
      status: 201,
      body: { email, role, spaceIds: [space.id] },
    },
  );
  const actor = new Browser();
  await actor.me();
  await actor.request('identity', `/invites/${invite.token}/accept`, {
    method: 'POST',
    status: 201,
    body: { email, name: label, password },
  });
  await actor.me();
  await actor.request('identity', `/invites/${invite.token}/accept`, {
    method: 'POST',
    status: 404,
    body: { email },
  });
  return actor;
}
const author = await join('member', 'author'),
  reviewer = await join('leader', 'reviewer'),
  reader = await join('executive', 'reader'),
  outsider = await join('member', 'outsider');
await check(
  'user preferences persist, isolate users and reject stale versions',
  async () => {
    const first = await author.request('identity', '/account/preferences');
    assert.equal(first.version, 0);
    const saved = await author.request('identity', '/account/preferences', {
      method: 'PATCH',
      body: { version: 0, pinnedSpaces: [space.id], compact: true },
    });
    assert.equal(saved.version, 1);
    assert.deepEqual(
      (await author.request('identity', '/account/preferences')).pinnedSpaces,
      [space.id],
    );
    assert.deepEqual(
      (await reviewer.request('identity', '/account/preferences')).pinnedSpaces,
      [],
    );
    await author.request('identity', '/account/preferences', {
      method: 'PATCH',
      status: 409,
      body: { version: 0, compact: false },
    });
    await author.request('identity', '/account/preferences', {
      method: 'PATCH',
      status: 404,
      body: { version: 1, pinnedSpaces: [randomUUID()] },
    });
    await anon.request('identity', '/account/preferences', { status: 401 });
  },
);
await check(
  'calendar persistence, ownership, version conflict and deletion',
  async () => {
    const body = {
      title: '배포 일정',
      startsAt: '2026-12-03T01:00:00.000Z',
      endsAt: '2026-12-03T02:00:00.000Z',
      kind: 'team',
    };
    const event = await author.request('document', spacePath + '/events', {
      method: 'POST',
      status: 201,
      body,
    });
    const path = spacePath + '/events/' + event.id;
    assert.ok(
      (await reviewer.request('document', spacePath + '/events')).items.some(
        (e) => e.id === event.id,
      ),
    );
    await reviewer.request('document', path, {
      method: 'PATCH',
      status: 403,
      body: { ...body, version: 1 },
    });
    const updated = await author.request('document', path, {
      method: 'PATCH',
      body: { ...body, title: '수정 일정', version: 1 },
    });
    assert.equal(updated.version, 2);
    await author.request('document', path, {
      method: 'PATCH',
      status: 409,
      body: { ...body, version: 1 },
    });
    await author.request('document', spacePath + '/events', {
      method: 'POST',
      status: 400,
      body: { ...body, endsAt: '2026-12-02T00:00:00Z' },
    });
    await admin.request('document', path, {
      method: 'DELETE',
      body: { version: 2 },
    });
    assert.ok(
      !(await author.request('document', spacePath + '/events')).items.some(
        (e) => e.id === event.id,
      ),
    );
  },
);
await check('single-use invitations and last-admin protection', async () => {
  await admin.request(
    'identity',
    `/companies/${company}/members/${admin.userId}`,
    { method: 'PATCH', status: 409, body: { role: 'member' } },
  );
  await admin.request(
    'identity',
    `/companies/${company}/members/${author.userId}`,
    {
      method: 'PATCH',
      body: { role: 'admin' },
    },
  );
  const promoted = await author.me();
  assert.ok(promoted.companies[0].isAdministrator);
  assert.equal(Boolean(promoted.companies[0].employeeEnabled), false);
  assert.equal(promoted.spaces.find((s) => s.id === space.id).role, 'admin');
  await admin.request(
    'identity',
    `/companies/${company}/members/${author.userId}`,
    {
      method: 'PATCH',
      body: { role: 'member' },
    },
  );
  const demoted = await author.me();
  assert.equal(Boolean(demoted.companies[0].isAdministrator), false);
  assert.ok(demoted.companies[0].employeeEnabled);
  await author.request('identity', `/companies/${company}/spaces`, {
    method: 'POST',
    status: 403,
    body: { name: '승격 취소 후 생성 거부' },
  });
});
await check('space settings are administrator-only', async () => {
  await author.request('identity', spacePath + '/settings', {
    method: 'PATCH',
    status: 403,
    body: { description: 'not allowed' },
  });
  await admin.request('identity', spacePath + '/settings', {
    method: 'PATCH',
    body: { description: '검사', report: { notify: false } },
  });
  const saved = await admin.request('identity', spacePath + '/settings', {
    method: 'PATCH',
    body: { report: { language: 'ko' } },
  });
  assert.equal(saved.description, '검사');
  assert.equal(saved.report.notify, false);
  assert.equal(saved.report.language, 'ko');
});
const content = {
  schemaVersion: 1,
  blocks: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: '검사 본문 3 * 7 * 8 <build-id>', styles: {} },
      ],
    },
  ],
};
let doc = await author.request('document', spacePath + '/documents', {
  method: 'POST',
  status: 201,
  body: {
    title: 'API 통합 검사',
    content,
    reviewerId: reviewer.userId,
    referenceIds: [reader.userId],
  },
});
const path = spacePath + '/documents/' + doc.id;
await check(
  'document ACL excludes unrelated members and administrators',
  async () => {
    await outsider.request('document', path, { status: 404 });
    await admin.request('document', path, { status: 404 });
    assert.equal((await reader.request('document', path)).id, doc.id);
  },
);
await check('optimistic version prevents lost updates', async () => {
  const old = doc.version;
  doc = await author.request('document', path, {
    method: 'PATCH',
    body: { version: old, title: 'API 수정' },
  });
  await author.request('document', path, {
    method: 'PATCH',
    status: 409,
    body: { version: old, title: '오래된 수정' },
  });
  assert.equal((await author.request('document', path)).title, 'API 수정');
  assert.match(doc.body, /3 \* 7 \* 8 <build-id>/);
});
await check('comment roles and concurrent single reply', async () => {
  await author.request('document', path + '/comments', {
    method: 'POST',
    status: 403,
    body: { body: '작성자 원댓글' },
  });
  const comment = await reviewer.request('document', path + '/comments', {
    method: 'POST',
    status: 201,
    body: { body: '근거를 추가해 주세요' },
  });
  await reader.request('document', path + '/comments', {
    method: 'POST',
    status: 403,
    body: { body: '참조자 답글', parentId: comment.id },
  });
  // Both valid HTTP outcomes are asserted without assuming which request wins.
  const submit = async () => {
    const response = await fetch(
      services.document + '/v1' + path + '/comments',
      {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          Origin: origin,
          'Content-Type': 'application/json',
          'X-CSRF-Token': author.csrf,
          Cookie: [...author.jar].map(([k, v]) => `${k}=${v}`).join('; '),
        },
        body: JSON.stringify({ body: '추가했습니다', parentId: comment.id }),
      },
    );
    await response.arrayBuffer();
    return response.status;
  };
  assert.deepEqual(
    (await Promise.all([submit(), submit()])).sort(),
    [201, 409],
  );
  const comments = await author.request('document', path + '/comments');
  assert.equal(
    comments.items.filter((c) => c.parentId === comment.id).length,
    1,
  );
});
await check(
  'reject / request again / approve preserve history and comments',
  async () => {
    doc = await author.request('document', path + '/review-request', {
      method: 'POST',
      status: 201,
      body: { version: doc.version },
    });
    doc = await reviewer.request('document', path + '/reject', {
      method: 'POST',
      status: 201,
      body: { version: doc.version, reason: '근거 보완' },
    });
    doc = await author.request('document', path + '/review-request', {
      method: 'POST',
      status: 201,
      body: { version: doc.version },
    });
    doc = await reviewer.request('document', path + '/approve', {
      method: 'POST',
      status: 201,
      body: { version: doc.version },
    });
    assert.equal(doc.status, 'approved');
    assert.equal(doc.currentReason, null);
    assert.ok(
      (await author.request('document', path + '/history')).items.some(
        (item) => item.reason === '근거 보완',
      ),
    );
    assert.ok(
      (await author.request('document', path + '/comments')).items.some(
        (item) => item.body === '반려 사유: 근거 보완',
      ),
    );
  },
);
await check(
  'notifications use actual transitions, ownership and read state',
  async () => {
    const notifications = (await author.request('document', '/notifications'))
      .items;
    assert.ok(
      notifications.some(
        (n) => n.kind === 'approve' && n.documentId === doc.id,
      ),
    );
    assert.ok(
      notifications.some((n) => n.kind === 'reject' && n.documentId === doc.id),
    );
    assert.deepEqual(
      notifications.map((n) => n.createdAt),
      [...notifications]
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((n) => n.createdAt),
    );
    const first = await author.request('document', '/notifications?limit=1');
    const second = await author.request(
      'document',
      '/notifications?limit=1&cursor=' + first.nextCursor,
    );
    assert.equal(first.items[0].id, notifications[0].id);
    assert.equal(second.items[0].id, notifications[1].id);
    const missingCursor = Buffer.from(randomUUID()).toString('base64url');
    await author.request('document', '/notifications?cursor=' + missingCursor, {
      status: 400,
    });
    await outsider.request(
      'document',
      '/notifications?cursor=' + first.nextCursor,
      { status: 400 },
    );
    const item = notifications[0];
    await outsider.request('document', `/notifications/${item.id}/read`, {
      method: 'PATCH',
      status: 404,
    });
    await author.request('document', `/notifications/${item.id}/read`, {
      method: 'PATCH',
    });
    assert.ok(
      (await author.request('document', '/notifications')).items.find(
        (n) => n.id === item.id,
      ).readAt,
    );
    assert.equal(
      (await admin.request('document', '/notifications')).items.length,
      0,
    );
    assert.equal(
      (await outsider.request('document', '/notifications')).items.length,
      0,
    );
  },
);
await check(
  'membership revocation immediately blocks document reads',
  async () => {
    const preference = await reader.request('identity', '/account/preferences');
    await reader.request('identity', '/account/preferences', {
      method: 'PATCH',
      body: { version: preference.version, pinnedSpaces: [space.id] },
    });
    await admin.request(
      'identity',
      `/companies/${company}/members/${reader.userId}`,
      { method: 'PATCH', body: { status: 'disabled' } },
    );
    await reader.request('document', path, { status: 404 });
    assert.deepEqual(
      (await reader.request('identity', '/account/preferences')).pinnedSpaces,
      [],
    );
    assert.equal(
      (await reader.request('document', '/notifications')).items.length,
      0,
    );
  },
);
await check(
  'soft deletion and same-name recreation isolate old documents',
  async () => {
    await admin.request('identity', spacePath, {
      method: 'DELETE',
      status: 400,
      body: { confirmName: 'incorrect' },
    });
    await admin.request('identity', spacePath, {
      method: 'DELETE',
      body: { confirmName: spaceName },
    });
    assert.ok(!(await admin.me()).spaces.some((item) => item.id === space.id));
    await author.request('document', path, { status: 404 });
    const replacement = await admin.request(
      'identity',
      `/companies/${company}/spaces`,
      {
        method: 'POST',
        status: 201,
        body: { name: spaceName, memberIds: [author.userId] },
      },
    );
    assert.notEqual(replacement.id, space.id);
    await author.request(
      'document',
      `/spaces/${replacement.id}/documents/${doc.id}`,
      { status: 404 },
    );
    await admin.request('identity', `/spaces/${replacement.id}`, {
      method: 'DELETE',
      body: { confirmName: spaceName },
    });
  },
);
console.log(
  `${checks} integration scenarios passed. Unique local fixture accounts remain; test spaces were soft-deleted.`,
);
