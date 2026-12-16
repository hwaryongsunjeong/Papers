// Isolated MySQL + SNS/SQS-compatible LocalStack. Never uses AWS accounts or existing databases.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { database } from '@papers/server';
import {
  SNSClient,
  CreateTopicCommand,
  SubscribeCommand,
  PublishCommand,
} from '@aws-sdk/client-sns';
import { OutboxPublisher } from '../dist/events/publisher.js';
import { LearningReceiver } from '../../document/dist/learning/receiver.js';
import { receiveAndAcknowledge } from '../../document/dist/learning/delivery.js';
const {
  SQSClient,
  CreateQueueCommand,
  GetQueueAttributesCommand,
  SetQueueAttributesCommand,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  SendMessageCommand,
  ChangeMessageVisibilityCommand,
} = createRequire(new URL('../../document/package.json', import.meta.url))(
  '@aws-sdk/client-sqs',
);
const run = promisify(execFile),
  delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function wait(label, probe) {
  for (let i = 0; i < 120; i++) {
    if (await probe()) return;
    await delay(500);
  }
  throw new Error(label + ' timed out');
}
async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const done = new Promise((r) => child.once('exit', r));
  child.kill('SIGTERM');
  await done;
}
export async function checkDelivery({ db, env, base }) {
  const name = 'papers-delivery-' + randomBytes(5).toString('hex');
  let started = false;
  const children = [],
    pools = [];
  let sns, sqs;
  try {
    await run(
      'docker',
      [
        'run',
        '-d',
        '--rm',
        '--name',
        name,
        '-p',
        '127.0.0.1::4566',
        '-e',
        'SERVICES=sns,sqs',
        '-e',
        'SQS_ENDPOINT_STRATEGY=dynamic',
        'localstack/localstack:4.0.3',
      ],
      { timeout: 120000 },
    );
    started = true;
    const port = (await run('docker', ['port', name, '4566/tcp'])).stdout
      .trim()
      .split(':')
      .at(-1);
    const endpoint = 'http://127.0.0.1:' + port;
    await wait('LocalStack', async () => {
      try {
        return (
          await fetch(endpoint + '/_localstack/health', {
            signal: AbortSignal.timeout(3000),
          })
        ).ok;
      } catch {
        return false;
      }
    });
    console.log('Ready: isolated SNS/SQS-compatible broker');
    const config = {
      region: 'us-east-1',
      endpoint,
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
      maxAttempts: 1,
      requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 },
    };
    sns = new SNSClient(config);
    sqs = new SQSClient(config);
    const topic = (
      await sns.send(new CreateTopicCommand({ Name: 'papers-lms-test' }))
    ).TopicArn;
    async function queue(name, dlq) {
      const QueueUrl = (
        await sqs.send(
          new CreateQueueCommand({
            QueueName: name,
            Attributes: {
              VisibilityTimeout: '1',
              ...(dlq
                ? {
                    RedrivePolicy: JSON.stringify({
                      deadLetterTargetArn: dlq,
                      maxReceiveCount: 5,
                    }),
                  }
                : {}),
            },
          }),
        )
      ).QueueUrl;
      const attrs = await sqs.send(
        new GetQueueAttributesCommand({
          QueueUrl,
          AttributeNames: ['QueueArn'],
        }),
      );
      return { url: QueueUrl, arn: attrs.Attributes.QueueArn };
    }
    const logDlq = await queue('logs-dlq'),
      detailDlq = await queue('details-dlq'),
      logs = await queue('logs', logDlq.arn),
      details = await queue('details', detailDlq.arn);
    for (const [q, type] of [
      [logs, 'learning_log'],
      [details, 'learning_detail'],
    ]) {
      await sqs.send(
        new SetQueueAttributesCommand({
          QueueUrl: q.url,
          Attributes: {
            Policy: JSON.stringify({
              Version: '2012-10-17',
              Statement: [
                {
                  Effect: 'Allow',
                  Principal: { Service: 'sns.amazonaws.com' },
                  Action: 'sqs:SendMessage',
                  Resource: q.arn,
                  Condition: { ArnEquals: { 'aws:SourceArn': topic } },
                },
              ],
            }),
          },
        }),
      );
      await sns.send(
        new SubscribeCommand({
          TopicArn: topic,
          Protocol: 'sqs',
          Endpoint: q.arn,
          Attributes: {
            RawMessageDelivery: 'true',
            FilterPolicy: JSON.stringify({
              message_type:
                type === 'learning_log'
                  ? [type, 'reference', 'review']
                  : [type],
            }),
          },
        }),
      );
    }
    await db.query('CREATE DATABASE document_delivery_test');
    const documentEnv = {
      ...env,
      DOCUMENT_DB_HOST: env.LMS_DB_HOST,
      DOCUMENT_DB_PORT: env.LMS_DB_PORT,
      DOCUMENT_DB_NAME: 'document_delivery_test',
      DOCUMENT_DB_USER: 'root',
      DOCUMENT_DB_PASSWORD: env.LMS_DB_PASSWORD,
    };
    try {
      await run(process.execPath, ['dist/migrate-v2.js'], {
        cwd: fileURLToPath(new URL('../../document/', import.meta.url)),
        env: documentEnv,
        timeout: 180000,
      });
    } catch (error) {
      throw new Error(
        'Document test migration failed (' +
          (error.killed ? 'timeout' : String(error.code ?? 'unknown')) +
          ')',
      );
    }
    await db.query("CREATE USER 'delivery_publisher'@'%' IDENTIFIED BY ?", [
      env.LMS_DB_PASSWORD,
    ]);
    await db.query(
      "GRANT SELECT,UPDATE ON lms_test.lms_outbox TO 'delivery_publisher'@'%'",
    );
    await db.query(
      "GRANT SELECT ON lms_test.learning_log TO 'delivery_publisher'@'%'",
    );
    await db.query("CREATE USER 'delivery_receiver'@'%' IDENTIFIED BY ?", [
      env.LMS_DB_PASSWORD,
    ]);
    for (const table of [
      'document_lms_review',
      'document_lms_reference',
      'document_inbox',
      'document_learning_log',
      'document_learning_detail',
    ])
      await db.query(
        'GRANT SELECT,INSERT,UPDATE ON document_delivery_test.' +
          table +
          " TO 'delivery_receiver'@'%'",
      );
    Object.assign(process.env, {
      LMS_DB_HOST: env.LMS_DB_HOST,
      LMS_DB_PORT: env.LMS_DB_PORT,
      LMS_DB_NAME: 'lms_test',
      LMS_DB_USER: 'delivery_publisher',
      LMS_DB_PASSWORD: env.LMS_DB_PASSWORD,
      ...Object.fromEntries(
        Object.entries(documentEnv).filter(([k]) =>
          k.startsWith('DOCUMENT_DB_'),
        ),
      ),
      DOCUMENT_DB_USER: 'delivery_receiver',
    });
    const pubDb = database('lms'),
      receiverDb = database('document');
    pools.push(pubDb, receiverDb);
    const receiver = new LearningReceiver(receiverDb);
    await assert.rejects(
      pubDb.query('SELECT * FROM document_delivery_test.document_inbox'),
    );
    await assert.rejects(
      receiverDb.query('SELECT * FROM lms_test.learning_log'),
    );
    const runtime = {
      ...documentEnv,
      LMS_DB_USER: 'delivery_publisher',
      DOCUMENT_DB_USER: 'delivery_receiver',
      AWS_REGION: 'us-east-1',
      AWS_ACCESS_KEY_ID: 'test',
      AWS_SECRET_ACCESS_KEY: 'test',
      AWS_SESSION_TOKEN: '',
      AWS_EC2_METADATA_DISABLED: 'true',
      LMS_SNS_ENDPOINT: endpoint,
      DOCUMENT_SQS_ENDPOINT: endpoint,
      LMS_EVENTS_TOPIC_ARN: topic,
      DOCUMENT_LMS_LOG_QUEUE_URL: logs.url,
      DOCUMENT_LMS_DETAIL_QUEUE_URL: details.url,
    };
    delete runtime.AWS_PROFILE;
    const child = (path, cwd) => {
      const c = spawn(process.execPath, [path], {
        cwd,
        env: runtime,
        stdio: ['ignore', 'ignore', 'inherit'],
      });
      children.push(c);
      return c;
    };
    const inspectQueues = async () => {
      for (const [label, q] of [
        ['base', logs],
        ['dlq', logDlq],
      ]) {
        const r = await sqs.send(
          new GetQueueAttributesCommand({
            QueueUrl: q.url,
            AttributeNames: [
              'ApproximateNumberOfMessages',
              'ApproximateNumberOfMessagesNotVisible',
              'ApproximateNumberOfMessagesDelayed',
            ],
          }),
        );
        console.error('Queue diagnostic', label, r.Attributes);
      }
    };
    if (process.env.LMS_TEST_DELIVERY_FOCUS === 'reviews') {
      const { checkReviewDelivery } =
        await import('./check-review-delivery.mjs');
      await checkReviewDelivery({
        db,
        base,
        receiver,
        child,
        stop,
        wait,
        inspectQueues,
      });
      return;
    }
    const [originals] = await db.query(
      'SELECT event_id,payload FROM lms_outbox ORDER BY available_at,event_id LIMIT 1',
    );
    const original = originals[0];
    await db.query('UPDATE lms_outbox SET payload=? WHERE event_id=?', [
      '{}',
      original.event_id,
    ]);
    assert.equal(
      await new OutboxPublisher(pubDb, async () => {
        throw new Error('Invalid payload must not reach SNS');
      }).runOnce(),
      'blocked',
    );
    await db.query('UPDATE lms_outbox SET payload=? WHERE event_id=?', [
      typeof original.payload === 'string'
        ? original.payload
        : JSON.stringify(original.payload),
      original.event_id,
    ]);
    const retryEnv = { ...env, LMS_DB_USER: 'delivery_publisher' };
    await run(
      process.execPath,
      ['dist/events/retry.js', '--', original.event_id],
      { cwd: fileURLToPath(new URL('../', import.meta.url)), env: retryEnv },
    );
    const fail = new OutboxPublisher(pubDb, async () => {
      throw new Error('simulated SNS failure');
    });
    assert.equal(await fail.runOnce(), 'retry');
    const [retry] = await db.query(
      "SELECT event_id,published_at,available_at>UTC_TIMESTAMP(3) AS retry_scheduled FROM lms_outbox WHERE last_error_code='PUBLISH_FAILED'",
    );
    assert.equal(retry.length, 1);
    assert.equal(retry[0].published_at, null);
    assert.equal(retry[0].retry_scheduled, 1);
    await db.query(
      'UPDATE lms_outbox SET available_at=UTC_TIMESTAMP(3) WHERE event_id=?',
      [retry[0].event_id],
    );
    const publish = async (event) =>
      sns.send(
        new PublishCommand({
          TopicArn: topic,
          Message: JSON.stringify(event),
          MessageAttributes: {
            type: { DataType: 'String', StringValue: event.type },
            version: { DataType: 'Number', StringValue: '1' },
            message_type: {
              DataType: 'String',
              StringValue:
                event.type === 'lms.learning_log.recorded'
                  ? 'learning_log'
                  : 'learning_detail',
            },
          },
        }),
      );
    const publisher = new OutboxPublisher(pubDb, publish);
    await Promise.all([publisher.runOnce(), publisher.runOnce()]);
    const publisherProcess = child(
      'dist/events/main.js',
      fileURLToPath(new URL('../', import.meta.url)),
    );
    await wait('publisher drain', async () => {
      const [r] = await db.query(
        'SELECT COUNT(*) AS n FROM lms_outbox WHERE published_at IS NULL',
      );
      return r[0].n === 0;
    });
    await stop(publisherProcess);
    const read = async (q, visibility = 30) =>
      (
        await sqs.send(
          new ReceiveMessageCommand({
            QueueUrl: q.url,
            MaxNumberOfMessages: 1,
            WaitTimeSeconds: 1,
            VisibilityTimeout: visibility,
            MessageSystemAttributeNames: ['ApproximateReceiveCount'],
          }),
        )
      ).Messages?.[0];
    let detail;
    await wait('detail message', async () => !!(detail = await read(details)));
    const parsedDetail = JSON.parse(detail.Body);
    assert.equal(parsedDetail.type, 'lms.learning_detail.recorded');
    await receiveAndAcknowledge(receiver, detail.Body, async () => {
      await sqs.send(
        new DeleteMessageCommand({
          QueueUrl: details.url,
          ReceiptHandle: detail.ReceiptHandle,
        }),
      );
    });
    const [noLog] = await db.query(
      'SELECT COUNT(*) AS n FROM document_delivery_test.document_learning_log WHERE log_id=?',
      [parsedDetail.payload.log_id],
    );
    assert.equal(noLog[0].n, 0);
    let log;
    await wait('log message', async () => !!(log = await read(logs)));
    const parsedLog = JSON.parse(log.Body);
    assert.equal(parsedLog.type, 'lms.learning_log.recorded');
    await db.query(
      "CREATE TRIGGER document_delivery_test.fail_copy BEFORE INSERT ON document_delivery_test.document_learning_log FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='test rollback'",
    );
    try {
      await assert.rejects(receiver.accept(log.Body));
      const [r] = await db.query(
        'SELECT COUNT(*) AS n FROM document_delivery_test.document_inbox WHERE event_id=?',
        [parsedLog.event_id],
      );
      assert.equal(r[0].n, 0);
    } finally {
      await db.query('DROP TRIGGER document_delivery_test.fail_copy');
    }
    await sqs.send(
      new ChangeMessageVisibilityCommand({
        QueueUrl: logs.url,
        ReceiptHandle: log.ReceiptHandle,
        VisibilityTimeout: 0,
      }),
    );
    const consumerProcess = child(
      'dist/learning/main.js',
      fileURLToPath(new URL('../../document/', import.meta.url)),
    );
    await wait('consumer drain', async () => {
      const [r] = await db.query(
        'SELECT (SELECT COUNT(*) FROM lms_outbox) AS expected,(SELECT COUNT(*) FROM document_delivery_test.document_inbox WHERE processed_at IS NOT NULL) AS actual',
      );
      return r[0].actual === r[0].expected;
    });
    await stop(consumerProcess);
    const [match] = await db.query(
      `SELECT COUNT(*) AS n FROM learning_log l LEFT JOIN document_delivery_test.document_learning_log d ON d.log_id=l.log_id WHERE d.log_id IS NULL OR d.event_name<>l.event_name OR NOT(d.score<=>l.score)`,
    );
    assert.equal(match[0].n, 0);
    assert.equal(await receiver.accept(log.Body), 'duplicate');
    await assert.rejects(
      receiveAndAcknowledge(receiver, log.Body, async () => {
        throw new Error('lost ack');
      }),
    );
    assert.equal(await receiver.accept(log.Body), 'duplicate');
    const same = { ...parsedLog, event_id: randomUUID() };
    await receiver.accept(JSON.stringify(same));
    const [natural] = await db.query(
      'SELECT COUNT(*) AS n FROM document_delivery_test.document_learning_log WHERE log_id=?',
      [parsedLog.payload.log_id],
    );
    assert.equal(natural[0].n, 1);
    const conflict = {
      ...same,
      event_id: randomUUID(),
      payload: {
        ...same.payload,
        device_os: same.payload.device_os === 'Other' ? 'Linux' : 'Other',
      },
    };
    await assert.rejects(receiver.accept(JSON.stringify(conflict)));
    const [rolled] = await db.query(
      'SELECT COUNT(*) AS n FROM document_delivery_test.document_inbox WHERE event_id=?',
      [conflict.event_id],
    );
    assert.equal(rolled[0].n, 0);
    await assert.rejects(
      receiver.accept(
        JSON.stringify({ ...parsedLog, payload: conflict.payload }),
      ),
    );
    await db.query(
      'UPDATE lms_outbox SET published_at=NULL,lease_token=?,leased_until=DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 60 SECOND) WHERE event_id=?',
      [randomUUID(), parsedLog.event_id],
    );
    assert.equal(await publisher.runOnce(), 'idle');
    // Simulate crash after SNS publish, before published_at. Republish preserves event identity.
    await db.query(
      'UPDATE lms_outbox SET published_at=NULL,lease_token=?,leased_until=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 SECOND) WHERE event_id=?',
      [randomUUID(), parsedLog.event_id],
    );
    assert.equal(await publisher.runOnce(), 'published');
    let duplicate;
    await wait('republished', async () => !!(duplicate = await read(logs)));
    assert.equal(JSON.parse(duplicate.Body).event_id, parsedLog.event_id);
    await receiveAndAcknowledge(receiver, duplicate.Body, async () => {
      await sqs.send(
        new DeleteMessageCommand({
          QueueUrl: logs.url,
          ReceiptHandle: duplicate.ReceiptHandle,
        }),
      );
    });
    // Unknown schema versions remain unacknowledged and broker redrive moves them after 5 receives.
    const poison = { ...parsedLog, event_id: randomUUID(), version: 999 };
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: logs.url,
        MessageBody: JSON.stringify(poison),
      }),
    );
    const policy = await sqs.send(
      new GetQueueAttributesCommand({
        QueueUrl: logs.url,
        AttributeNames: ['RedrivePolicy'],
      }),
    );
    assert.equal(
      Number(JSON.parse(policy.Attributes.RedrivePolicy).maxReceiveCount),
      5,
    );
    let dead;
    const receiveCounts = [];
    for (let i = 0; i < 60 && !dead; i++) {
      const message = await read(logs, 0);
      if (message) {
        assert.equal(JSON.parse(message.Body).event_id, poison.event_id);
        receiveCounts.push(Number(message.Attributes?.ApproximateReceiveCount));
        await assert.rejects(
          receiveAndAcknowledge(receiver, message.Body, async () => {
            throw new Error('must not acknowledge');
          }),
        );
      }
      dead = await read(logDlq);
    }
    assert.ok(
      dead,
      'Expected invalid version in DLQ; receive counts=' +
        JSON.stringify(receiveCounts),
    );
    assert.equal(JSON.parse(dead.Body).event_id, poison.event_id);
    const corrected = { ...poison, version: 1 };
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: logs.url,
        MessageBody: JSON.stringify(corrected),
      }),
    );
    let redriven;
    await wait('redriven', async () => !!(redriven = await read(logs)));
    await receiveAndAcknowledge(receiver, redriven.Body, async () => {
      await sqs.send(
        new DeleteMessageCommand({
          QueueUrl: logs.url,
          ReceiptHandle: redriven.ReceiptHandle,
        }),
      );
    });
    await sqs.send(
      new DeleteMessageCommand({
        QueueUrl: logDlq.url,
        ReceiptHandle: dead.ReceiptHandle,
      }),
    );
    console.log(
      'PASS: actual LMS records -> worker SNS publish -> filtered SQS queues -> Document worker commit/ack; detail-first, source/event dedup, rollback, retry/backoff, lease recovery, invalid-version DLQ and same-ID recovery; isolated LocalStack, not AWS deployment',
    );
    const { checkReferenceDelivery } =
      await import('./check-reference-delivery.mjs');
    await checkReferenceDelivery({
      db,
      env,
      base,
      receiver,
      child,
      stop,
      wait,
    });
    const { checkReviewDelivery } = await import('./check-review-delivery.mjs');
    await checkReviewDelivery({
      db,
      base,
      receiver,
      child,
      stop,
      wait,
      inspectQueues,
    });
  } finally {
    for (const c of children) await stop(c);
    for (const p of pools) await p.end();
    sns?.destroy();
    sqs?.destroy();
    if (started) await run('docker', ['stop', name], { timeout: 60000 });
  }
}
