import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { S3Client } from '@aws-sdk/client-s3';
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  GetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import { database } from '@papers/server';
import { ExportStorage } from './storage.js';
import { S3Artifacts } from './artifacts.js';
import { ExportWorker, receiveExport } from './worker.js';
import { IdentityV2 } from '../v2/identity.js';
@Module({ providers: [IdentityV2] })
class ExportModule {}
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  const { bucket, region } = new ExportStorage().configuration();
  const QueueUrl = process.env.DOCUMENT_EXPORT_QUEUE_URL;
  if (
    !QueueUrl ||
    !/^https:\/\/sqs\.[a-z0-9-]+\.amazonaws\.com\/\d{12}\/[\w-]+$/.test(
      QueueUrl,
    ) ||
    !process.env.IDENTITY_INTERNAL_URL
  )
    throw new Error('Export worker configuration invalid');
  const sqs = new SQSClient({ region, maxAttempts: 1 });
  const s3 = new S3Client({ region, maxAttempts: 1 });
  const artifacts = new S3Artifacts(s3, bucket);
  const db = database('document');
  const app = await NestFactory.createApplicationContext(ExportModule, {
    logger: false,
  });
  let stopped = false;
  const stop = new AbortController();
  const shutdown = () => {
    stopped = true;
    stop.abort();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  try {
    await artifacts.verifyVersioning();
    const queue = await sqs.send(
      new GetQueueAttributesCommand({
        QueueUrl,
        AttributeNames: ['RedrivePolicy'],
      }),
      { abortSignal: AbortSignal.timeout(10000) },
    );
    if (!queue.Attributes?.RedrivePolicy)
      throw new Error('Export queue requires DLQ');
    const worker = new ExportWorker(db, artifacts, app.get(IdentityV2));
    let cleaned = 0;
    while (!stopped) {
      try {
        if (Date.now() - cleaned > 60000) {
          cleaned = Date.now();
          try {
            await worker.cleanupOnce();
          } catch {
            console.error('Document export cleanup deferred; will retry');
          }
        }
        const response = await sqs.send(
          new ReceiveMessageCommand({
            QueueUrl,
            MaxNumberOfMessages: 1,
            WaitTimeSeconds: 10,
            VisibilityTimeout: 240,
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
          const result = await receiveExport(worker, message.Body, async () => {
            await sqs.send(
              new DeleteMessageCommand({
                QueueUrl,
                ReceiptHandle: message.ReceiptHandle,
              }),
              { abortSignal: AbortSignal.timeout(10000) },
            );
          });
          console.log('Document export:', result);
        }
      } catch {
        if (!stopped) {
          console.error('Document export deferred; retry/DLQ applies');
          await delay(1000);
        }
      }
    }
  } finally {
    sqs.destroy();
    s3.destroy();
    await db.end();
    await app.close();
  }
}
main().catch(() => {
  console.error(
    'Document export startup failed; check private runtime configuration',
  );
  process.exitCode = 1;
});
