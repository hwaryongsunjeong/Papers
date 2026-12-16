import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
} from '@aws-sdk/client-sqs';
import { database } from '@papers/server';
import { LearningReceiver } from './receiver.js';
import { receiveAndAcknowledge } from './delivery.js';
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const region = process.env.AWS_REGION,
    logQueue = process.env.DOCUMENT_LMS_LOG_QUEUE_URL,
    detailQueue = process.env.DOCUMENT_LMS_DETAIL_QUEUE_URL;
  if (!region || !logQueue || !detailQueue || logQueue === detailQueue)
    throw new Error('Separate queues are required');
  const client = new SQSClient({
    region,
    endpoint: process.env.DOCUMENT_SQS_ENDPOINT,
    maxAttempts: 1,
  });
  const db = database('document'),
    receiver = new LearningReceiver(db);
  let stopped = false;
  const stop = new AbortController();
  const shutdown = () => {
    stopped = true;
    stop.abort();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  async function poll(QueueUrl: string) {
    while (!stopped) {
      try {
        const response = await client.send(
          new ReceiveMessageCommand({
            QueueUrl,
            MaxNumberOfMessages: 1,
            WaitTimeSeconds: 10,
            VisibilityTimeout: 60,
          }),
          {
            abortSignal: AbortSignal.any([
              stop.signal,
              AbortSignal.timeout(15000),
            ]),
          },
        );
        for (const message of response.Messages ?? []) {
          if (!message.Body || !message.ReceiptHandle) continue;
          try {
            const status = await receiveAndAcknowledge(
              receiver,
              message.Body,
              async () => {
                await client.send(
                  new DeleteMessageCommand({
                    QueueUrl,
                    ReceiptHandle: message.ReceiptHandle,
                  }),
                  { abortSignal: AbortSignal.timeout(10000) },
                );
              },
            );
            console.log('Document LMS receive:', status);
          } catch {
            console.error(
              'Document LMS message not acknowledged; retry/DLQ policy applies',
            );
          }
        }
      } catch {
        if (!stopped) {
          console.error('Document LMS queue unavailable; will retry');
          await delay(1000);
        }
      }
    }
  }
  try {
    await Promise.all([poll(logQueue), poll(detailQueue)]);
  } finally {
    client.destroy();
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Document LMS receiver startup failed; check private runtime configuration',
  );
  process.exitCode = 1;
});
