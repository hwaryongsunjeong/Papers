import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  SendMessageCommand,
  GetQueueAttributesCommand,
} from '@aws-sdk/client-sqs';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { database } from '@papers/server';
import { IdentityV2 } from '../v2/identity.js';
import { CurrentConsent } from './consent.js';
import { SesMailSender } from './ses.js';
import { ParentMailScheduler } from './scheduler.js';
import { ParentMailWorker, receiveParentMail } from './worker.js';
@Module({ providers: [IdentityV2] })
class MailModule {}
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function main() {
  const region = process.env.AWS_REGION,
    QueueUrl = process.env.DOCUMENT_PARENT_MAIL_QUEUE_URL,
    dlq = process.env.DOCUMENT_PARENT_MAIL_DLQ_URL;
  const validQueue = (url: string | undefined) =>
    url &&
    /^https:\/\/sqs\.[a-z0-9-]+\.amazonaws\.com\/\d{12}\/[\w-]+$/.test(url);
  if (
    process.env.DOCUMENT_PARENT_MAIL_WORKER_ENABLED !== 'true' ||
    !region ||
    !validQueue(QueueUrl) ||
    !validQueue(dlq) ||
    QueueUrl === dlq ||
    QueueUrl === process.env.DOCUMENT_EXPORT_QUEUE_URL ||
    !process.env.IDENTITY_INTERNAL_URL
  )
    throw new Error('Parent mail configuration invalid');
  const consent = new CurrentConsent(
    process.env.LMS_INTERNAL_URL ?? '',
    process.env.LMS_DOCUMENT_TOKEN ?? '',
  );
  const ses = new SESv2Client({
    region,
    maxAttempts: 1,
    requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 },
  });
  const sender = new SesMailSender(
    ses,
    process.env.DOCUMENT_PARENT_MAIL_FROM ?? '',
    process.env.DOCUMENT_PARENT_MAIL_SES_CONFIGURATION_SET ?? '',
  );
  const sqs = new SQSClient({ region, maxAttempts: 1 });
  const db = database('document');
  const app = await NestFactory.createApplicationContext(MailModule, {
    logger: false,
  });
  let stopped = false;
  const stop = new AbortController();
  const shutdown = () => {
    stopped = true;
    stop.abort();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  try {
    const [source, target] = await Promise.all([
      sqs.send(
        new GetQueueAttributesCommand({
          QueueUrl,
          AttributeNames: ['RedrivePolicy'],
        }),
      ),
      sqs.send(
        new GetQueueAttributesCommand({
          QueueUrl: dlq,
          AttributeNames: ['QueueArn'],
        }),
      ),
    ]);
    if (
      !source.Attributes?.RedrivePolicy ||
      JSON.parse(source.Attributes.RedrivePolicy).deadLetterTargetArn !==
        target.Attributes?.QueueArn
    )
      throw new Error('Parent mail DLQ mismatch');
    const scheduler = new ParentMailScheduler(db),
      worker = new ParentMailWorker(db, app.get(IdentityV2), consent, sender);
    while (!stopped) {
      try {
        await scheduler.runOnce();
      } catch {
        console.error('Parent mail schedule deferred; will retry');
      }
      try {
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
          const result = await receiveParentMail(
            worker,
            message.Body,
            async () => {
              await sqs.send(
                new DeleteMessageCommand({
                  QueueUrl,
                  ReceiptHandle: message.ReceiptHandle,
                }),
                { abortSignal: AbortSignal.timeout(10000) },
              );
            },
            async (body) => {
              const output = await sqs.send(
                new SendMessageCommand({ QueueUrl: dlq, MessageBody: body }),
                { abortSignal: AbortSignal.timeout(10000) },
              );
              if (!output.MessageId) throw Error('DLQ acknowledgement missing');
            },
          );
          console.log('Parent mail:', result);
        }
      } catch {
        if (!stopped) {
          console.error('Parent mail receive deferred; retry/DLQ applies');
          await delay(1000);
        }
      }
    }
  } finally {
    ses.destroy();
    sqs.destroy();
    await db.end();
    await app.close();
  }
}
main().catch(() => {
  console.error(
    'Parent mail worker startup failed; check private runtime configuration',
  );
  process.exitCode = 1;
});
