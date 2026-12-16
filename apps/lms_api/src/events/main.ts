import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { database } from '@papers/server';
import { OutboxPublisher } from './publisher.js';
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const region = process.env.AWS_REGION,
    topic = process.env.LMS_EVENTS_TOPIC_ARN;
  if (!region || !topic) throw new Error('Configuration missing');
  const client = new SNSClient({
    region,
    endpoint: process.env.LMS_SNS_ENDPOINT,
    maxAttempts: 1,
  });
  const db = database('lms');
  let stopped = false;
  process.once('SIGINT', () => {
    stopped = true;
  });
  process.once('SIGTERM', () => {
    stopped = true;
  });
  const publisher = new OutboxPublisher(db, async (event) => {
    await client.send(
      new PublishCommand({
        TopicArn: topic,
        Message: JSON.stringify(event),
        MessageAttributes: {
          type: { DataType: 'String', StringValue: event.type },
          version: { DataType: 'Number', StringValue: '1' },
          message_type: {
            DataType: 'String',
            StringValue:
              event.type === 'lms.review.changed'
                ? 'review'
                : event.type === 'lms.reference.updated'
                  ? 'reference'
                  : event.type === 'lms.learning_log.recorded'
                    ? 'learning_log'
                    : 'learning_detail',
          },
        },
      }),
      { abortSignal: AbortSignal.timeout(10000) },
    );
  });
  try {
    while (!stopped) {
      try {
        const status = await publisher.runOnce();
        if (status === 'idle') await delay(500);
        else console.log('LMS outbox:', status);
      } catch {
        console.error('LMS outbox unavailable; will retry');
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
    'LMS publisher startup failed; check private runtime configuration',
  );
  process.exitCode = 1;
});
