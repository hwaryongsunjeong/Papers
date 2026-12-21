import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { IdentityV2 } from '../dist/v2/identity.js';
import { CurrentConsent } from '../dist/parent-mail/consent.js';
import { SesMailSender } from '../dist/parent-mail/ses.js';
import { ParentMailScheduler } from '../dist/parent-mail/scheduler.js';
import {
  ParentMailWorker,
  receiveParentMail,
  renderParentAttachment,
} from '../dist/parent-mail/worker.js';
import { DocumentOutboxPublisher } from '../dist/events/publisher.js';

export async function checkParentMailWorker({
  db,
  call,
  create,
  makeDocument,
  actor,
  learner,
  setOutboxFailure,
  loseNextBarrier,
  failNextSent,
}) {
  // Retire only earlier synthetic fixtures so scheduler tests operate on a controlled due set.
  await db.execute(
    "UPDATE document_parent_mail SET status='cancelled',cancelled_at=UTC_TIMESTAMP(3),error_code=NULL WHERE status IN ('queued','scheduled','processing')",
  );
  const recipient = 'success@simulator.amazonses.com';
  await db.execute(
    'UPDATE document_lms_reference SET payload=? WHERE entity_id=?',
    [
      JSON.stringify({ ...learner, guardian_email: recipient }),
      learner.user_id,
    ],
  );
  let granted = true,
    email = recipient,
    consentStatus = 200,
    active = true,
    identityStatus = 200,
    mode = 'accept',
    reads = 0;
  const requests = [],
    mailbox = [],
    dlq = [];
  let ack = 0;
  const token = 'local-test-token-'.repeat(3);
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url.startsWith('/internal/v2/users')) {
      res.writeHead(identityStatus);
      res.end(
        JSON.stringify({
          items: [
            {
              id: actor,
              name: '검증 직원',
              role: 'STAFF',
              department_key: 'service',
              is_active: active,
              notification_preferences: { review: true, comments: true },
            },
          ],
        }),
      );
      return;
    }
    if (req.url.startsWith('/internal/v1/learners/')) {
      assert.equal(req.headers.authorization, 'Bearer ' + token);
      reads++;
      res.writeHead(consentStatus);
      res.end(
        JSON.stringify({
          user_id: learner.user_id,
          guardian_email: email,
          granted,
          version: 1,
          updated_at: '2026-12-17T00:00:00.000Z',
        }),
      );
      return;
    }
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/v2/email/outbound-emails');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString());
    requests.push(input);
    if (mode === 'throttle') {
      res.writeHead(429, { 'x-amzn-errortype': 'TooManyRequestsException' });
      res.end(JSON.stringify({ message: 'Synthetic throttle' }));
      return;
    }
    const raw = Buffer.from(input.Content.Raw.Data, 'base64');
    mailbox.push(raw);
    if (mode === 'ambiguous') {
      req.socket.destroy();
      return;
    }
    res.end(JSON.stringify({ MessageId: 'local-' + randomUUID() }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  process.env.IDENTITY_INTERNAL_URL = base;
  const client = new SESv2Client({
    region: 'us-east-1',
    endpoint: base,
    maxAttempts: 1,
    credentials: {
      accessKeyId: 'LOCAL_TEST_ONLY',
      secretAccessKey: 'LOCAL_TEST_ONLY',
    },
  });
  const sender = new SesMailSender(
      client,
      'reports@paperbird.cloud',
      'papers-parent-mail',
    ),
    consent = new CurrentConsent(base, token),
    identity = new IdentityV2(),
    scheduler = new ParentMailScheduler(db);
  const quickRender = async () => ({
    title: '합성 학습 리포트',
    pdf: Buffer.from('%PDF-fixture'),
  });
  const worker = new ParentMailWorker(
    db,
    identity,
    consent,
    sender,
    quickRender,
  );
  const fresh = async (body = {}) => {
    const doc = await makeDocument();
    return create(doc, body);
  };
  const row = async (job) => {
    const [[value]] = await db.query(
      'SELECT * FROM document_parent_mail WHERE id=?',
      [job.id],
    );
    return value;
  };
  const dispatch = async (job) => {
    await scheduler.runOnce();
    const [[event]] = await db.query(
      "SELECT * FROM document_outbox WHERE aggregate_id=? AND event_type='document.parent_mail.dispatch' ORDER BY occurred_at DESC,event_id DESC LIMIT 1",
      [job.id],
    );
    assert(event, 'Expected due dispatch');
    return {
      id: event.event_id,
      body: JSON.stringify({
        event_id: event.event_id,
        type: event.event_type,
        version: 1,
        producer: 'document',
        occurred_at: new Date(
          event.occurred_at.replace(' ', 'T') + 'Z',
        ).toISOString(),
        payload: event.payload,
      }),
    };
  };
  const due = async (job) =>
    db.execute(
      'UPDATE document_parent_mail SET available_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND),dispatch_after=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
      [job.id],
    );
  const receive = (w, body) =>
    receiveParentMail(
      w,
      body,
      async () => {
        ack++;
      },
      async (event) => {
        dlq.push(JSON.parse(event));
      },
    );
  try {
    const future = await fresh({
      scheduled_at: new Date(Date.now() + 3600000).toISOString(),
    });
    assert.equal(await scheduler.runOnce(), 0);
    assert.equal((await row(future)).dispatch_version, 0);
    const immediate = await fresh();
    setOutboxFailure(true);
    await assert.rejects(scheduler.runOnce());
    setOutboxFailure(false);
    assert.equal((await row(immediate)).dispatch_version, 0);
    const scans = await Promise.all([scheduler.runOnce(), scheduler.runOnce()]);
    assert.equal(
      scans.reduce((a, b) => a + b, 0),
      1,
    );
    const event = await dispatch(immediate);
    let published;
    assert.equal(
      await new DocumentOutboxPublisher(
        db,
        async (item) => {
          published = item;
        },
        'parent-mail',
      ).runOnce(event.id),
      'published',
    );
    assert.equal(published.type, 'document.parent_mail.dispatch');
    const real = new ParentMailWorker(
      db,
      identity,
      consent,
      sender,
      renderParentAttachment,
    );
    const results = await Promise.all([
      receive(real, JSON.stringify(published)),
      receive(real, JSON.stringify(published)),
    ]);
    assert(results.includes('sent'));
    assert(results.every((r) => ['sent', 'busy', 'duplicate'].includes(r)));
    assert.equal(mailbox.length, 1);
    assert.equal(reads, 1);
    assert.equal((await call(`parent-mails/${immediate.id}`)).status, 'sent');
    assert((await row(immediate)).last_consent_checked_at);
    assert.equal((await row(immediate)).last_consent_version, 1);
    assert.equal(await receive(real, event.body), 'duplicate');
    assert.equal(mailbox.length, 1);
    const mime = mailbox[0].toString();
    assert(mime.includes('Content-Type: application/pdf'));
    assert.deepEqual(requests[0].Destination, { ToAddresses: [recipient] });
    const attachment = mime.match(
      /Content-Type: application\/pdf\r\n[\s\S]*?\r\n\r\n([A-Za-z0-9+/=\r\n]+)\r\n--/,
    )[1];
    const pdf = Buffer.from(attachment.replace(/\r\n/g, ''), 'base64');
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert(pdf.length > 10000);
    if (process.env.PARENT_MAIL_TEST_OUTPUT) {
      await mkdir(process.env.PARENT_MAIL_TEST_OUTPUT, { recursive: true });
      await writeFile(
        join(process.env.PARENT_MAIL_TEST_OUTPUT, 'mail.eml'),
        mailbox[0],
      );
      await writeFile(
        join(process.env.PARENT_MAIL_TEST_OUTPUT, 'attachment.pdf'),
        pdf,
      );
    }
    console.log(
      `PASS request → due scheduler → Outbox publisher → current LMS HTTP consent → real Chromium PDF → real SES SDK HTTP/MIME local mailbox (${pdf.length} PDF bytes); duplicate delivery sent once`,
    );
    // Advance only this fixture's due time; no application clock or production schedule changes.
    await db.execute(
      'UPDATE document_parent_mail SET scheduled_at=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?',
      [future.id],
    );
    assert.equal(await receive(worker, (await dispatch(future)).body), 'sent');
    const cancelled = await fresh(),
      cancelEvent = await dispatch(cancelled);
    await call(`parent-mails/${cancelled.id}/cancel`, {
      method: 'POST',
      body: { expected_version: 1 },
    });
    const sentCount = mailbox.length;
    assert.equal(await receive(worker, cancelEvent.body), 'duplicate');
    assert.equal(mailbox.length, sentCount);
    const withdrawn = await fresh();
    granted = false;
    assert.equal(
      await receive(worker, (await dispatch(withdrawn)).body),
      'blocked',
    );
    assert.equal((await row(withdrawn)).error_code, 'CONSENT_DENIED');
    granted = true;
    const changed = await fresh();
    email = 'changed@simulator.amazonses.com';
    assert.equal(
      await receive(worker, (await dispatch(changed)).body),
      'blocked',
    );
    assert.equal((await row(changed)).error_code, 'RECIPIENT_CHANGED');
    email = recipient;
    const disabled = await fresh();
    active = false;
    assert.equal(
      await receive(worker, (await dispatch(disabled)).body),
      'blocked',
    );
    active = true;
    const identityDown = await fresh();
    identityStatus = 503;
    assert.equal(
      await receive(worker, (await dispatch(identityDown)).body),
      'retry',
    );
    identityStatus = 200;
    await call(`parent-mails/${identityDown.id}/cancel`, {
      method: 'POST',
      body: { expected_version: (await row(identityDown)).version },
    });
    const duringRender = await fresh();
    const revoker = new ParentMailWorker(
      db,
      identity,
      consent,
      sender,
      async () => {
        granted = false;
        return quickRender();
      },
    );
    assert.equal(
      await receive(revoker, (await dispatch(duringRender)).body),
      'blocked',
    );
    granted = true;
    const changedDoc = await fresh();
    const editor = new ParentMailWorker(
      db,
      identity,
      consent,
      sender,
      async () => {
        await db.execute('UPDATE document SET version=version+1 WHERE id=?', [
          changedDoc.document_id,
        ]);
        return quickRender();
      },
    );
    assert.equal(
      await receive(editor, (await dispatch(changedDoc)).body),
      'blocked',
    );
    assert.equal(mailbox.length, sentCount);
    const unavailable = await fresh();
    consentStatus = 503;
    let old;
    for (const expected of ['retry', 'retry', 'failed']) {
      await due(unavailable);
      const e = await dispatch(unavailable);
      old ??= e.body;
      assert.equal(await receive(worker, e.body), expected);
    }
    assert.equal((await row(unavailable)).error_code, 'CONSENT_UNAVAILABLE');
    assert.equal((await row(unavailable)).attempts, 3);
    assert(dlq.some((e) => e.payload.mail_id === unavailable.id));
    consentStatus = 200;
    assert.equal(await receive(worker, old), 'obsolete');
    console.log(
      'PASS due-time gating, scheduler atomicity/concurrency, cancellation, consent withdrawal during render, changed recipient/source, requester revocation, Identity/LMS outages, bounded retry and DLQ before ACK',
    );
    const throttled = await fresh();
    mode = 'throttle';
    const first = await dispatch(throttled);
    assert.equal(await receive(worker, first.body), 'retry');
    assert.equal((await row(throttled)).send_started_at, null);
    mode = 'accept';
    await due(throttled);
    const second = await dispatch(throttled);
    assert.equal(await receive(worker, first.body), 'obsolete');
    assert.equal(await receive(worker, second.body), 'sent');
    const ambiguous = await fresh();
    mode = 'ambiguous';
    const ambiguousEvent = await dispatch(ambiguous);
    const beforeUnknown = mailbox.length;
    assert.equal(await receive(worker, ambiguousEvent.body), 'failed');
    assert.equal((await row(ambiguous)).error_code, 'DELIVERY_UNKNOWN');
    assert.equal(mailbox.length, beforeUnknown + 1);
    mode = 'accept';
    assert.equal(await receive(worker, ambiguousEvent.body), 'failed');
    assert.equal(mailbox.length, beforeUnknown + 1);
    const evidenceSql = await readFile(
      new URL(
        '../../../tracks/fullstack/docs/operations/checks/document-mail-delivery.sql',
        import.meta.url,
      ),
      'utf8',
    );
    async function evidence() {
      const [[result]] = await db.query(
        evidenceSql.replace('WHERE m.id = @mail_id', 'WHERE m.id = ?'),
        [ambiguous.id],
      );
      return result.server_evidence;
    }
    assert.equal(await evidence(), 'not_sent_or_unknown');
    const timestamp = '2026-12-18T02:00:00.000Z';
    const delivery = {
      eventType: 'Delivery',
      mail: {
        messageId: 'local-accepted',
        timestamp,
        tags: { 'papers-mail-id': [ambiguous.id] },
      },
      delivery: { timestamp },
    };
    const raw = JSON.stringify(delivery);
    await Promise.all([
      receive(worker, raw),
      receive(worker, JSON.stringify({ Type: 'Notification', Message: raw })),
    ]);
    const resolved = await call(`parent-mails/${ambiguous.id}`);
    assert.equal(resolved.status, 'sent');
    assert.equal(resolved.delivery.status, 'delivered');
    assert.equal(await evidence(), 'server_delivered');
    assert.equal((await row(ambiguous)).last_error_code, 'DELIVERY_UNKNOWN');
    const [[total]] = await db.query(
      'SELECT COUNT(*) AS n FROM document_parent_mail_delivery_event WHERE mail_id=?',
      [ambiguous.id],
    );
    assert.equal(Number(total.n), 1);
    await receive(
      worker,
      JSON.stringify({
        ...delivery,
        eventType: 'Complaint',
        mail: { ...delivery.mail, messageId: 'other' },
        complaint: { timestamp },
      }),
    );
    assert.equal((await row(ambiguous)).delivery_status, 'delivered');
    // The audit flags the extra event even though it cannot change the delivery state.
    assert.equal(await evidence(), 'check_correlation');
    await receive(
      worker,
      JSON.stringify({
        ...delivery,
        eventType: 'Complaint',
        complaint: { timestamp },
      }),
    );
    assert.equal((await row(ambiguous)).delivery_status, 'complained');
    assert.equal(await evidence(), 'adverse');
    const beforeAck = ack;
    await assert.rejects(
      receive(worker, JSON.stringify({ ...delivery, mail: {} })),
    );
    assert.equal(ack, beforeAck);
    await receive(
      worker,
      JSON.stringify({
        ...delivery,
        mail: { ...delivery.mail, tags: { 'papers-mail-id': [randomUUID()] } },
      }),
    );
    assert.equal(ack, beforeAck + 1);
    const barrier = await fresh();
    loseNextBarrier();
    const beforeBarrier = mailbox.length;
    assert.equal(
      await receive(worker, (await dispatch(barrier)).body),
      'failed',
    );
    assert.equal((await row(barrier)).error_code, 'DELIVERY_UNKNOWN');
    assert.equal(mailbox.length, beforeBarrier);
    const afterSend = await fresh();
    failNextSent();
    const afterEvent = await dispatch(afterSend);
    assert.equal(await receive(worker, afterEvent.body), 'failed');
    assert.equal((await row(afterSend)).error_code, 'DELIVERY_UNKNOWN');
    const afterCount = mailbox.length;
    await receive(worker, afterEvent.body);
    assert.equal(mailbox.length, afterCount);
    const crashed = await fresh(),
      crashEvent = await dispatch(crashed);
    await db.execute(
      "UPDATE document_parent_mail SET status='processing',attempts=1,send_started_at=UTC_TIMESTAMP(3),lease_token=?,leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?",
      [randomUUID(), crashed.id],
    );
    await receive(
      worker,
      JSON.stringify({
        ...delivery,
        mail: { ...delivery.mail, tags: { 'papers-mail-id': [crashed.id] } },
      }),
    );
    assert.equal((await row(crashed)).status, 'processing');
    assert.equal(await receive(worker, crashEvent.body), 'failed');
    assert.equal((await row(crashed)).error_code, 'DELIVERY_UNKNOWN');
    assert.equal(mailbox.length, afterCount);
    await scheduler.runOnce();
    await scheduler.runOnce();
    assert.equal((await row(crashed)).status, 'sent');
    assert.equal((await row(crashed)).delivery_status, 'delivered');
    assert.equal(mailbox.length, afterCount);
    console.log(
      'PASS SES duplicate, mismatched provider, malformed and unrelated messages, unknown resolution and early event reconciliation',
    );
    const recover = await fresh(),
      recoverEvent = await dispatch(recover);
    await db.execute(
      "UPDATE document_parent_mail SET status='processing',attempts=1,lease_token=?,leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE id=?",
      [randomUUID(), recover.id],
    );
    assert.equal(await receive(worker, recoverEvent.body), 'sent');
    const stale = await fresh();
    const fenced = new ParentMailWorker(
      db,
      identity,
      consent,
      sender,
      async () => {
        await db.execute(
          'UPDATE document_parent_mail SET lease_token=? WHERE id=?',
          [randomUUID(), stale.id],
        );
        return quickRender();
      },
    );
    const countBeforeFence = mailbox.length;
    assert.equal(
      await receive(fenced, (await dispatch(stale)).body),
      'lease_lost',
    );
    assert.equal(mailbox.length, countBeforeFence);
    assert(ack > 0);
    console.log(
      'PASS explicit SES throttle retry, obsolete generation, ambiguous socket response, lost barrier commit, post-accept DB failure, crash recovery and fencing; no uncertain delivery was re-sent',
    );
  } finally {
    setOutboxFailure(false);
    client.destroy();
    await new Promise((r) => server.close(r));
  }
}
