// One-off compatibility verification using the EXISTING unfiltered LMS base queue.
// This does not replace the production two-queue receiver configuration.
// Publishes pending real Outbox rows; only acknowledges IDs present in this LMS DB.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { lmsEventEnvelopeSchema } from "../../../packages/schemas/dist/index.js";
import { runtimeEnvironment } from "./aws-service.mjs";
import { database } from "../../../packages/server/dist/index.js";
import { OutboxPublisher } from "../../../apps/lms_api/dist/events/publisher.js";
import { LearningReceiver } from "../../../apps/document/dist/learning/receiver.js";
const requireLms = createRequire(
  new URL("../../../apps/lms_api/package.json", import.meta.url),
);
const requireDoc = createRequire(
  new URL("../../../apps/document/package.json", import.meta.url),
);
const {
  SNSClient,
  PublishCommand,
  ListSubscriptionsByTopicCommand,
  GetSubscriptionAttributesCommand,
} = requireLms("@aws-sdk/client-sns");
const {
  SQSClient,
  GetQueueAttributesCommand,
  ReceiveMessageCommand,
  DeleteMessageCommand,
  ChangeMessageVisibilityCommand,
} = requireDoc("@aws-sdk/client-sqs");
const topic = "arn:aws:sns:us-east-1:973042980684:papers-lms-events";
const queue =
  "https://sqs.us-east-1.amazonaws.com/973042980684/papers-document-lms-events";
const queueArn =
  "arn:aws:sqs:us-east-1:973042980684:papers-document-lms-events";
const config = { region: "us-east-1", maxAttempts: 1 };
const sns = new SNSClient(config),
  sqs = new SQSClient(config);
const send = (client, command) =>
  client.send(command, { abortSignal: AbortSignal.timeout(20000) });
async function main() {
  Object.assign(
    process.env,
    await runtimeEnvironment("lms"),
    await runtimeEnvironment("document"),
  );
  const lms = database("lms"),
    document = database("document");
  let stop = false;
  try {
    const subs = await send(
      sns,
      new ListSubscriptionsByTopicCommand({ TopicArn: topic }),
    );
    const subscription = subs.Subscriptions?.find(
      (s) => s.Endpoint === queueArn,
    );
    assert.ok(subscription, "Existing base subscription is required");
    const { Attributes: attrs } = await send(
      sns,
      new GetSubscriptionAttributesCommand({
        SubscriptionArn: subscription.SubscriptionArn,
      }),
    );
    assert.equal(attrs.RawMessageDelivery, "true");
    assert.ok(
      !attrs.FilterPolicy || attrs.FilterPolicy === "{}",
      "This one-off verifier requires the existing unfiltered base queue",
    );
    const status = await send(
      sqs,
      new GetQueueAttributesCommand({
        QueueUrl: queue,
        AttributeNames: [
          "ApproximateNumberOfMessages",
          "ApproximateNumberOfMessagesNotVisible",
        ],
      }),
    );
    console.log("Existing queue counts:", status.Attributes);
    const [events] = await lms.query(
      "SELECT event_id FROM lms_outbox ORDER BY event_id",
    );
    assert.ok(events.length > 0, "Outbox must contain real source events");
    const targets = new Set(events.map((e) => e.event_id));
    const [done] = await document.query(
      "SELECT event_id FROM document_inbox WHERE consumer_name='Document_Service' AND processed_at IS NOT NULL",
    );
    const consumed = new Set(
      done.map((e) => e.event_id).filter((id) => targets.has(id)),
    );
    const receiver = new LearningReceiver(document);
    const publisher = new OutboxPublisher(lms, async (event) => {
      const message_type = {
        "lms.reference.updated": "reference",
        "lms.review.changed": "review",
        "lms.learning_log.recorded": "learning_log",
        "lms.learning_detail.recorded": "learning_detail",
      }[event.type];
      try {
        await send(
          sns,
          new PublishCommand({
            TopicArn: topic,
            Message: JSON.stringify(event),
            MessageAttributes: {
              type: { DataType: "String", StringValue: event.type },
              version: { DataType: "Number", StringValue: "1" },
              message_type: { DataType: "String", StringValue: message_type },
            },
          }),
        );
      } catch (error) {
        console.error(
          "SNS publish error:",
          /^[A-Za-z0-9]+$/.test(error.name ?? "") ? error.name : "SDKError",
        );
        throw error;
      }
    });
    const deadline = Date.now() + 15 * 60 * 1000;
    async function publish() {
      let count = 0;
      while (!stop && Date.now() < deadline) {
        const result = await publisher.runOnce();
        if (result === "idle") {
          console.log("Publish complete:", count);
          return;
        }
        assert.equal(
          result,
          "published",
          "Publisher must not leave failed/blocked events",
        );
        if (++count % 20 === 0) console.log("Published:", count);
      }
      if (!stop) throw new Error("Publish deadline exceeded");
    }
    async function consume() {
      while (!stop && consumed.size < targets.size && Date.now() < deadline) {
        const result = await send(
          sqs,
          new ReceiveMessageCommand({
            QueueUrl: queue,
            MaxNumberOfMessages: 10,
            WaitTimeSeconds: 5,
            VisibilityTimeout: 120,
          }),
        );
        for (const message of result.Messages ?? []) {
          const parsed = JSON.parse(message.Body ?? "{}");
          if (!targets.has(parsed.event_id)) {
            await send(
              sqs,
              new ChangeMessageVisibilityCommand({
                QueueUrl: queue,
                ReceiptHandle: message.ReceiptHandle,
                VisibilityTimeout: 0,
              }),
            );
            throw new Error("Unknown message left unacknowledged");
          }
          await receiver.accept(message.Body);
          await send(
            sqs,
            new DeleteMessageCommand({
              QueueUrl: queue,
              ReceiptHandle: message.ReceiptHandle,
            }),
          );
          consumed.add(parsed.event_id);
          if (consumed.size % 20 === 0)
            console.log("Document committed:", consumed.size);
        }
      }
      if (!stop)
        assert.equal(
          consumed.size,
          targets.size,
          "All target events must commit",
        );
    }
    const tasks = [publish(), consume()].map((p) =>
      p.catch((error) => {
        console.error(
          "Failure class:",
          /^[A-Za-z0-9_]+$/.test(error.name ?? "") ? error.name : "Error",
        );
        if (/^[A-Z0-9_]+$/.test(error.code ?? ""))
          console.error("Failure code:", error.code);
        console.error(
          String(error.stack ?? "")
            .split("\n")
            .slice(1)
            .filter((line) => /^\s+at /.test(line))
            .slice(0, 3)
            .join("\n"),
        );
        stop = true;
        throw error;
      }),
    );
    const results = await Promise.allSettled(tasks);
    for (const result of results)
      if (result.status === "rejected") throw result.reason;
    const [pending] = await lms.query(
      "SELECT COUNT(*) AS count FROM lms_outbox WHERE published_at IS NULL",
    );
    assert.equal(pending[0].count, 0);
    const [sources] = await lms.query(
      "SELECT event_id,event_type,payload FROM lms_outbox",
    );
    const expected = new Map();
    for (const source of sources) {
      const event = lmsEventEnvelopeSchema.parse({
        event_id: source.event_id,
        type: source.event_type,
        version: 1,
        occurred_at: new Date().toISOString(),
        producer: "lms_api",
        payload:
          typeof source.payload === "string"
            ? JSON.parse(source.payload)
            : source.payload,
      });
      const p = event.payload;
      const kind = event.type;
      const key =
        kind +
        ":" +
        (kind === "lms.reference.updated"
          ? p.data.kind + ":" + p.entity_id
          : kind === "lms.review.changed"
            ? p.review_id
            : p.log_id);
      const revision = p.revision ?? p.source_version ?? 1;
      if (!expected.has(key) || expected.get(key).revision < revision)
        expected.set(key, {
          revision,
          hash: createHash("sha256").update(JSON.stringify(p)).digest("hex"),
        });
    }
    const tables = [
      [
        "lms.reference.updated",
        "document_lms_reference",
        "CONCAT(entity_kind,':',entity_id)",
      ],
      ["lms.review.changed", "document_lms_review", "review_id"],
      ["lms.learning_log.recorded", "document_learning_log", "log_id"],
      ["lms.learning_detail.recorded", "document_learning_detail", "log_id"],
    ];
    let matched = 0;
    for (const [kind, table, idColumn] of tables) {
      const [copies] = await document.query(
        `SELECT ${idColumn} AS id,source_hash FROM ${table}`,
      );
      for (const copy of copies) {
        const source = expected.get(kind + ":" + copy.id);
        if (source) {
          assert.equal(
            copy.source_hash,
            source.hash,
            "Source/copy payload hash",
          );
          matched++;
        }
      }
    }
    assert.equal(
      matched,
      expected.size,
      "All source snapshots must have matching copies",
    );
    console.log("Source/copy payload hashes matched:", matched);
    const [counts] = await document.query(
      "SELECT (SELECT COUNT(*) FROM document_lms_reference) AS reference_copies, (SELECT COUNT(*) FROM document_learning_log) AS learning_logs, (SELECT COUNT(*) FROM document_learning_detail) AS learning_details, (SELECT COUNT(*) FROM document_lms_review) AS reviews",
    );
    console.log(
      "PASS real AWS SNS/SQS -> Document committed known Outbox events:",
      targets.size,
      counts[0],
    );
  } finally {
    stop = true;
    await Promise.all([lms.end(), document.end()]);
  }
}
main()
  .catch((error) => {
    console.error(
      "Failure class:",
      /^[A-Za-z0-9_]+$/.test(error.name ?? "") ? error.name : "Error",
    );
    if (/^[A-Z0-9_]+$/.test(error.code ?? ""))
      console.error("Failure code:", error.code);
    console.error(
      String(error.stack ?? "")
        .split("\n")
        .slice(1)
        .filter((line) => /^\s+at /.test(line))
        .slice(0, 3)
        .join("\n"),
    );
    console.error(
      "Existing queue verification failed:",
      error instanceof assert.AssertionError
        ? error.message
        : "inspect private permissions/DB configuration; uncommitted messages were not deleted",
    );
    process.exitCode = 1;
  })
  .finally(() => {
    sns.destroy();
    sqs.destroy();
  });
