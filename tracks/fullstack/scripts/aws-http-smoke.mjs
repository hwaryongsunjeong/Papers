// Creates one isolated LEAD fixture; leaves it inactive and soft-deletes its document.
// Existing users/passwords are never modified. No credentials/cookies are logged.
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { runtimeEnvironment } from "./aws-service.mjs";
import { database } from "../../../packages/server/dist/index.js";
import { hashPassword } from "../../../apps/identity/dist/auth.js";
const origin = "https://paperbird.cloud";
async function main() {
  Object.assign(process.env, await runtimeEnvironment("identity"));
  const db = database("identity");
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
      { title: "[AWS 연결검증] 임시 문서", body: [] },
      201,
    );
    documentId = created.id;
    assert.equal(typeof documentId, "string");
    assert.equal(
      (await request("document", `documents/${documentId}`)).id,
      documentId,
    );
    await request(
      "document",
      `documents/${documentId}`,
      "DELETE",
      undefined,
      204,
    );
    documentId = undefined;
    console.log(
      "PASS deployed Document authenticated list/create/read/delete via public HTTPS",
    );
    await request("identity", "auth/logout", "POST", undefined, 204);
  } finally {
    if (documentId) {
      try {
        await request(
          "document",
          `documents/${documentId}`,
          "DELETE",
          undefined,
          204,
        );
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
    await db.end();
  }
}
main().catch((error) => {
  console.error(
    "AWS HTTP smoke failed:",
    error instanceof assert.AssertionError
      ? error.message
      : "private operation failed",
  );
  process.exitCode = 1;
});
