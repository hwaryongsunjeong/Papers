// Requires private Identity/Document DB runtime and DOCUMENT_EVENTS_TOPIC_ARN.
// Creates one isolated LEAD fixture; leaves it inactive and soft-deletes its document.
// Existing users/passwords are never modified. No credentials/cookies are logged.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../../../apps/document/package.json", import.meta.url),
);
const { SNSClient } = require("@aws-sdk/client-sns");
import { DocumentOutboxPublisher } from "../../../apps/document/dist/events/publisher.js";
import { documentSnsPublisher } from "../../../apps/document/dist/events/sns.js";
import { pathToFileURL } from "node:url";
import {
  database,
  transaction,
  rows,
  write,
} from "../../../packages/server/dist/index.js";
import { hashPassword } from "../../../apps/identity/dist/auth.js";
// Operator-only cleanup for this script's fixture, not a product deletion bypass.
export async function cleanupFixtureDocument(db, id, author) {
  await transaction(db, async (tx) => {
    const [doc] = await rows(
      tx,
      "SELECT * FROM document WHERE id=? FOR UPDATE",
      [id],
    );
    assert.ok(
      doc &&
        doc.author_user_id === author &&
        doc.title.startsWith("[AWS Outbox 검증]"),
    );
    if (doc.deleted_at) return;
    await write(
      tx,
      "UPDATE document SET deleted_at=UTC_TIMESTAMP(3),deleted_by=?,version=version+1 WHERE id=?",
      [author, id],
    );
    await write(
      tx,
      "INSERT INTO document_outbox(event_id,event_type,aggregate_id,payload) VALUES (?,?,?,?)",
      [
        randomUUID(),
        "document.document.changed",
        id,
        JSON.stringify({
          document_id: id,
          version: doc.version + 1,
          change: "deleted",
          department_key: doc.dept_key,
          kind: doc.kind,
          status: doc.status,
          deleted: true,
        }),
      ],
    );
  });
}
const origin = "https://paperbird.cloud";
export async function main() {
  assert.ok(
    process.env.DOCUMENT_EVENTS_TOPIC_ARN,
    "Document SNS topic required",
  );
  const db = database("identity");
  const documentDb = database("document");
  const sns = new SNSClient({ region: process.env.AWS_REGION, maxAttempts: 1 });
  const receipts = [];
  const sender = documentSnsPublisher(
    {
      send: async (...args) => {
        const result = await sns.send(...args);
        receipts.push({
          message_id: result.MessageId,
          event_id: JSON.parse(args[0].input.Message).event_id,
        });
        return result;
      },
    },
    process.env.DOCUMENT_EVENTS_TOPIC_ARN,
  );
  const publisher = new DocumentOutboxPublisher(documentDb, sender);
  const published = new Set();
  async function publishDocument() {
    const [events] = await documentDb.execute(
      "SELECT event_id,payload FROM document_outbox WHERE aggregate_id=? ORDER BY occurred_at,event_id",
      [documentId],
    );
    for (const event of events) {
      if (published.has(event.event_id)) continue;
      assert.equal(await publisher.runOnce(event.event_id), "published");
      published.add(event.event_id);
    }
  }
  const userId = randomUUID();
  const password = randomBytes(24).toString("base64url") + "!9a";
  const login = `aws-check-${userId.slice(0, 8)}@example.invalid`;
  let inserted = false,
    cookie = "",
    csrf = "",
    documentId;
  async function request(service, path, method = "GET", body, expected = 200) {
    const response = await fetch(`${origin}/api/${service}/v2/${path}`, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(25000),
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(csrf ? { "X-CSRF-Token": csrf } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(
      response.status,
      expected,
      `${service} ${method} ${path} HTTP status`,
    );
    const cookies = response.headers.getSetCookie();
    if (cookies.length)
      cookie = cookies.map((value) => value.split(";")[0]).join("; ");
    return expected === 204 ? undefined : response.json();
  }
  try {
    await db.execute(
      "INSERT INTO app_user(id,name,login_id,role,dept_key,password_hash,must_change_password) VALUES (?,?,?,'LEAD','service',?,0)",
      [userId, "AWS 연결검증 임시계정", login, await hashPassword(password)],
    );
    inserted = true;
    const session = await request("identity", "auth/login", "POST", {
      login_id: login,
      password,
    });
    assert.equal(session.user.id, userId);
    csrf = session.csrf_token;
    assert.equal((await request("identity", "auth/me")).user.id, userId);
    console.log(
      "PASS deployed Identity login/session via public HTTPS and AWS RDS",
    );
    await request("document", "documents?limit=1");
    const created = await request(
      "document",
      "documents",
      "POST",
      { title: "[AWS Outbox 검증] 임시 문서", body: [], reviewer_id: userId },
      201,
    );
    documentId = created.id;
    assert.equal(typeof documentId, "string");
    assert.equal(
      (await request("document", `documents/${documentId}`)).id,
      documentId,
    );
    await publishDocument();
    let current = await request(
      "document",
      `documents/${documentId}`,
      "PATCH",
      { version: created.version, title: "[AWS Outbox 검증] 수정 문서" },
    );
    await publishDocument();
    for (const action of [
      "request-review",
      "reject",
      "request-review",
      "approve",
    ]) {
      current = await request(
        "document",
        `documents/${documentId}/${action}`,
        "POST",
        {
          version: current.version,
          ...(action === "reject" ? { reason: "임시 전달 검증" } : {}),
        },
      );
      await publishDocument();
    }
    // Confirmed documents are intentionally immutable: clean only our fixture via its owner DB.
    await cleanupFixtureDocument(documentDb, documentId, userId);
    await publishDocument();
    const confirmedId = documentId;
    documentId = undefined;
    const draft = await request(
      "document",
      "documents",
      "POST",
      {
        title: "[AWS Outbox 검증] 삭제 API 문서",
        body: [],
        reviewer_id: userId,
      },
      201,
    );
    documentId = draft.id;
    await publishDocument();
    await request(
      "document",
      `documents/${documentId}`,
      "DELETE",
      undefined,
      204,
    );
    await publishDocument();
    assert.equal(published.size, 9);
    console.log(
      JSON.stringify({
        confirmed_document_id: confirmedId,
        deleted_draft_id: documentId,
        receipts,
        published: published.size,
      }),
    );
    documentId = undefined;
    console.log(
      "PASS deployed create/update/review/reject/approve and draft DELETE -> RDS Outbox -> SNS; confirmed fixture separately cleaned",
    );
    await request("identity", "auth/logout", "POST", undefined, 204);
  } finally {
    if (documentId) {
      try {
        await cleanupFixtureDocument(documentDb, documentId, userId);
        await publishDocument();
      } catch {
        console.error("Fixture document cleanup needs follow-up:", documentId);
      }
    }
    if (inserted) {
      await db.execute(
        "UPDATE app_user SET is_active=0,version=version+1 WHERE id=?",
        [userId],
      );
      await db.execute(
        "UPDATE login_session SET revoked_at=UTC_TIMESTAMP(3) WHERE user_id=? AND revoked_at IS NULL",
        [userId],
      );
      console.log("Fixture account disabled and sessions revoked:", userId);
    }
    sns.destroy();
    await documentDb.end();
    await db.end();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error) => {
    console.error(
      "AWS HTTP smoke failed:",
      error instanceof assert.AssertionError
        ? error.message
        : "private operation failed",
    );
    process.exitCode = 1;
  });
