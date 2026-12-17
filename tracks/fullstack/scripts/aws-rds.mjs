// Uses AWS CLI credentials in memory. Does not read .env or print secret values.
// Run from any directory: node tracks/fullstack/scripts/aws-rds.mjs inspect identity
// Explicit mutation: ... apply identity (inspect the plan first).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { createConnection } from "node:net";
import { fileURLToPath } from "node:url";

const account = "973042980684";
const region = "us-east-1";
const root = new URL("../../../", import.meta.url);
const require = createRequire(new URL("packages/server/package.json", root));
const { createPool } = require("mysql2/promise");
const [mode, service, extra] = process.argv.slice(2);
const targets = {
  identity: ["identity", "migrations-v2", "svc_identity"],
  document: ["document", "migrations-v2", "svc_document"],
  lms: ["lms_api", "migrations", "svc_lms"],
};
function aws(args) {
  try {
    return JSON.parse(
      execFileSync(
        "aws",
        [...args, "--region", region, "--output", "json", "--no-cli-pager"],
        {
          encoding: "utf8",
          timeout: 30000,
          stdio: ["ignore", "pipe", "pipe"],
          env: { ...process.env, AWS_PAGER: "" },
        },
      ),
    );
  } catch {
    throw new Error(
      `AWS ${args[0]} ${args[1]} failed; check credentials and permissions`,
    );
  }
}
async function main() {
  if (
    !["inspect", "apply"].includes(mode) ||
    !Object.hasOwn(targets, service) ||
    extra
  )
    throw new Error("Usage: aws-rds.mjs inspect|apply identity|document|lms");
  const caller = aws(["sts", "get-caller-identity"]);
  if (caller.Account !== account) throw new Error("Unexpected AWS account");
  const db = aws([
    "rds",
    "describe-db-instances",
    "--db-instance-identifier",
    "papers-mysql",
  ]).DBInstances[0];
  if (
    db.DBInstanceStatus !== "available" ||
    db.Engine !== "mysql" ||
    !db.Endpoint.Address.endsWith(".us-east-1.rds.amazonaws.com")
  )
    throw new Error("Unexpected RDS target or unavailable instance");
  const port = Number(process.env.PAPERS_RDS_TUNNEL_PORT ?? 13306);
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error("Invalid tunnel port");
  // Fail before retrieving secrets if the operator has not opened the tunnel.
  await new Promise((resolve, reject) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    socket.setTimeout(3000);
    socket.once("connect", () => {
      socket.destroy();
      resolve();
    });
    socket.once("error", () => {
      socket.destroy();
      reject(new Error("RDS tunnel unavailable"));
    });
    socket.once("timeout", () => {
      socket.destroy();
      reject(new Error("RDS tunnel timed out"));
    });
  });
  const caResponse = await fetch(
    "https://truststore.pki.rds.amazonaws.com/us-east-1/us-east-1-bundle.pem",
    { signal: AbortSignal.timeout(15000) },
  );
  if (!caResponse.ok) throw new Error("RDS CA download failed");
  const ca = await caResponse.text();
  if (!ca.includes("-----BEGIN CERTIFICATE-----"))
    throw new Error("Invalid RDS CA bundle");
  const [app, migrationDirectory, expectedUser] = targets[service];
  const secret = JSON.parse(
    aws([
      "secretsmanager",
      "get-secret-value",
      "--secret-id",
      `papers/${service}/db`,
    ]).SecretString,
  );
  if (
    secret.username !== expectedUser ||
    typeof secret.password !== "string" ||
    !secret.password
  )
    throw new Error("Unexpected service secret format or DB user");
  // The TCP stream goes through localhost; TLS still verifies the real RDS DNS name.
  const pool = createPool({
    host: db.Endpoint.Address,
    port: db.Endpoint.Port,
    stream: () => createConnection({ host: "127.0.0.1", port }),
    user: secret.username,
    password: secret.password,
    database: service,
    ssl: { ca, rejectUnauthorized: true, verifyIdentity: true },
    connectionLimit: 1,
    connectTimeout: 10000,
    timezone: "Z",
    dateStrings: true,
    charset: "utf8mb4",
    decimalNumbers: true,
    multipleStatements: false,
  });
  delete secret.password;
  let migrated = false;
  try {
    const [identity] = await pool.query(
      "SELECT DATABASE() AS db, CURRENT_USER() AS account",
    );
    if (
      identity[0].db !== service ||
      identity[0].account.split("@")[0] !== expectedUser
    )
      throw new Error("Unexpected connected DB identity");
    const [tls] = await pool.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'");
    if (!tls[0]?.Value) throw new Error("TLS is not active");
    const [tables] = await pool.query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME",
    );
    const tableNames = tables.map((t) => t.name);
    let applied = [];
    if (tableNames.includes("schema_migrations"))
      [applied] = await pool.query(
        "SELECT name, checksum FROM schema_migrations ORDER BY name",
      );
    const directory = new URL(`apps/${app}/${migrationDirectory}/`, root);
    const names = (await readdir(directory))
      .filter((f) => /^\d+.*\.sql$/.test(f))
      .sort();
    const pending = [];
    for (const name of names) {
      const source = await readFile(new URL(name, directory), "utf8");
      const previous = applied.find((row) => row.name === name);
      if (
        previous &&
        previous.checksum !== createHash("sha256").update(source).digest("hex")
      )
        throw new Error(`Migration checksum mismatch: ${name}`);
      if (!previous) pending.push(name);
    }
    if (applied.some((row) => !names.includes(row.name)))
      throw new Error("Unknown migration history; inspect before applying");
    if (!tableNames.includes("schema_migrations") && tableNames.length)
      throw new Error(
        "Existing tables without migration history; do not auto-adopt",
      );
    console.log(
      JSON.stringify(
        {
          service,
          account,
          region,
          mode,
          tls: true,
          tables: tableNames,
          applied: applied.map((row) => row.name),
          pending,
          backupDays: db.BackupRetentionPeriod,
          latestRestorable: db.LatestRestorableTime,
        },
        null,
        2,
      ),
    );
    if (mode === "apply" && pending.length) {
      const restorableAge =
        Date.now() - Date.parse(db.LatestRestorableTime ?? "");
      if (
        !(db.BackupRetentionPeriod > 0) ||
        !Number.isFinite(restorableAge) ||
        restorableAge < 0 ||
        restorableAge > 3600000
      )
        throw new Error("Recent RDS recovery point required before migration");
      const { migrate } = await import(
        new URL("packages/server/dist/index.js", root)
      );
      // Shared migrator acquires its DB lock, checks hashes again and closes the pool.
      migrated = true;
      await migrate(pool, fileURLToPath(directory));
      console.log(
        `Migration completed: ${service}. Run inspect again to confirm.`,
      );
    }
  } finally {
    if (!migrated) await pool.end();
  }
}
main().catch((error) => {
  // Never print SQL errors, connection options, subprocess output or secret values.
  const safe =
    error instanceof Error &&
    error.constructor === Error &&
    !("sql" in error) &&
    !("code" in error)
      ? error.message
      : "DB operation failed; inspect private connection and migration state";
  console.error(safe);
  process.exitCode = 1;
});
