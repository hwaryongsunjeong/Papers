import 'reflect-metadata';
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  SendMessageCommand,
  GetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import { database } from '@papers/server';
import { IdentityV2 } from '../v2/identity.js';
import { LabReportReceiver, receiveLabReport } from './receiver.js';
const timeout = () => ({ abortSignal: AbortSignal.timeout(10000) });
async function main() {
  const QueueUrl = process.env.DOCUMENT_AILAB_QUEUE_URL,
    dlq = process.env.DOCUMENT_AILAB_DLQ_URL,
    region = process.env.AWS_REGION;
  if (
    !QueueUrl ||
    !dlq ||
    QueueUrl === dlq ||
    !region ||
    !process.env.IDENTITY_INTERNAL_URL
  )
    throw Error('Missing configuration');
  const valid = new RegExp(
    `^https://sqs\\.${region.replaceAll('-', '\\-')}\\.amazonaws\\.com/\\d{12}/[\\w-]+$`,
  );
  if (!valid.test(QueueUrl) || !valid.test(dlq))
    throw Error('Invalid queue URL');
  const sqs = new SQSClient({ region, maxAttempts: 1 }),
    db = database('document');
  let stopped = false;
  const stop = new AbortController();
  const shutdown = () => {
    stopped = true;
    stop.abort();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  try {
    const q = await sqs.send(
      new GetQueueAttributesCommand({
        QueueUrl,
        AttributeNames: ['RedrivePolicy'],
      }),
      timeout(),
    );
    const d = await sqs.send(
      new GetQueueAttributesCommand({
        QueueUrl: dlq,
        AttributeNames: ['QueueArn'],
      }),
      timeout(),
    );
    const policy = JSON.parse(q.Attributes?.RedrivePolicy ?? '{}');
    if (
      !d.Attributes?.QueueArn ||
      policy.deadLetterTargetArn !== d.Attributes.QueueArn ||
      !Number.isSafeInteger(Number(policy.maxReceiveCount)) ||
      Number(policy.maxReceiveCount) < 4
    )
      throw Error('Expected DLQ and retry budget required');
    const receiver = new LabReportReceiver(db, new IdentityV2());
    while (!stopped) {
      try {
        const messages = await sqs.send(
          new ReceiveMessageCommand({
            QueueUrl,
            MaxNumberOfMessages: 1,
            WaitTimeSeconds: 10,
            VisibilityTimeout: 90,
          }),
          {
            abortSignal: AbortSignal.any([
              stop.signal,
              AbortSignal.timeout(15000),
            ]),
          },
        );
        for (const m of messages.Messages ?? []) {
          if (!m.Body || !m.ReceiptHandle) continue;
          const result = await receiveLabReport(
            receiver,
            m.Body,
            async () => {
              await sqs.send(
                new SendMessageCommand({ QueueUrl: dlq, MessageBody: m.Body }),
                timeout(),
              );
            },
            async () => {
              await sqs.send(
                new DeleteMessageCommand({
                  QueueUrl,
                  ReceiptHandle: m.ReceiptHandle,
                }),
                timeout(),
              );
            },
          );
          console.log('Document Lab report:', result);
        }
      } catch {
        if (!stopped) {
          console.error(
            'Document Lab receive deferred; retry/DLQ policy applies',
          );
          await new Promise((r) => setTimeout(r, 1000));
        }
      }
    }
  } finally {
    sqs.destroy();
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Document Lab receiver startup failed; check private configuration',
  );
  process.exitCode = 1;
});
