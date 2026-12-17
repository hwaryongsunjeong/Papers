import { SNSClient } from '@aws-sdk/client-sns';
import { database } from '@papers/server';
import {
  DocumentOutboxPublisher,
  outboxSelectors,
  type OutboxSelector,
} from './publisher.js';
import { documentSnsPublisher } from './sns.js';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  const eventType =
    process.env.DOCUMENT_OUTBOX_EVENT_TYPE ?? 'document.document.changed';
  if (!outboxSelectors.includes(eventType as OutboxSelector))
    throw new Error('Unsupported Outbox event type');
  const region = process.env.AWS_REGION;
  const topic = process.env.DOCUMENT_EVENTS_TOPIC_ARN;
  if (!region || !topic || !/^arn:[^:]+:sns:[^:]+:\d{12}:[\w-]+$/.test(topic))
    throw new Error('Configuration missing or invalid');
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.DOCUMENT_SNS_ENDPOINT
  )
    throw new Error('Endpoint override is for local development only');
  const client = new SNSClient({
    region,
    endpoint: process.env.DOCUMENT_SNS_ENDPOINT,
    maxAttempts: 1,
  });
  const db = database('document');
  const publisher = new DocumentOutboxPublisher(
    db,
    documentSnsPublisher(client, topic),
    eventType as OutboxSelector,
  );
  let stopped = false;
  process.once('SIGINT', () => {
    stopped = true;
  });
  process.once('SIGTERM', () => {
    stopped = true;
  });
  try {
    while (!stopped) {
      try {
        const status = await publisher.runOnce();
        if (status === 'idle') await delay(500);
        else console.log('Document outbox:', status);
      } catch {
        // Do not log SQL, credentials or document payloads.
        console.error('Document outbox unavailable; will retry');
        await delay(1000);
      }
    }
  } finally {
    client.destroy();
    await db.end();
  }
}
main().catch(() => {
  console.error(
    'Document publisher startup failed; check private runtime configuration',
  );
  process.exitCode = 1;
});
