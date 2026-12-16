// One-off operator run against AWS RDS via an existing local tunnel.
// EKS service deployment remains owned by infrastructure; this is not a daemon deployer.
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
const [service, action, extra] = process.argv.slice(2);
const root = new URL("../../../", import.meta.url);
const commands = {
  lms: {
    seed: "seed.js",
    references: "sync-reference-main.js",
    api: "main.js",
    publisher: "events/main.js",
  },
  document: { receiver: "learning/main.js" },
};
function aws(args) {
  try {
    return JSON.parse(
      execFileSync(
        "aws",
        [
          ...args,
          "--region",
          "us-east-1",
          "--output",
          "json",
          "--no-cli-pager",
        ],
        {
          encoding: "utf8",
          timeout: 30000,
          stdio: ["ignore", "pipe", "pipe"],
        },
      ),
    );
  } catch {
    throw new Error(`AWS ${args[0]} ${args[1]} failed`);
  }
}
export async function runtimeEnvironment(service) {
  if (!["identity", "document", "lms"].includes(service))
    throw new Error("Unknown service");
  if (aws(["sts", "get-caller-identity"]).Account !== "973042980684")
    throw new Error("Unexpected account");
  const db = aws([
    "rds",
    "describe-db-instances",
    "--db-instance-identifier",
    "papers-mysql",
  ]).DBInstances[0];
  if (
    db.DBInstanceStatus !== "available" ||
    !db.Endpoint.Address.endsWith(".us-east-1.rds.amazonaws.com")
  )
    throw new Error("Unexpected RDS target");
  const secret = JSON.parse(
    aws([
      "secretsmanager",
      "get-secret-value",
      "--secret-id",
      `papers/${service}/db`,
    ]).SecretString,
  );
  if (
    secret.username !== `svc_${service}` ||
    typeof secret.password !== "string" ||
    !secret.password
  )
    throw new Error("Unexpected DB secret format");
  const response = await fetch(
    "https://truststore.pki.rds.amazonaws.com/us-east-1/us-east-1-bundle.pem",
    { signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw new Error("RDS CA unavailable");
  const ca = await response.text();
  if (!ca.includes("-----BEGIN CERTIFICATE-----"))
    throw new Error("Invalid CA");
  const prefix = service.toUpperCase();
  const env = {
    ...process.env,
    NODE_ENV: "production",
    AWS_REGION: "us-east-1",
    HOST: "127.0.0.1",
    [prefix + "_DB_HOST"]: db.Endpoint.Address,
    [prefix + "_DB_PORT"]: String(db.Endpoint.Port),
    [prefix + "_DB_TUNNEL_PORT"]: process.env.PAPERS_RDS_TUNNEL_PORT ?? "13306",
    [prefix + "_DB_NAME"]: service,
    [prefix + "_DB_USER"]: secret.username,
    [prefix + "_DB_PASSWORD"]: secret.password,
    [prefix + "_DB_CA"]: ca,
    LMS_WEB_ORIGIN: "https://lms.paperbird.cloud",
  };
  delete secret.password;
  delete env.LMS_SNS_ENDPOINT;
  delete env.DOCUMENT_SQS_ENDPOINT;
  return env;
}
async function main() {
  if (
    extra ||
    !Object.hasOwn(commands, service) ||
    !Object.hasOwn(commands[service], action)
  )
    throw new Error(
      "Usage: aws-service.mjs lms seed|references|api|publisher OR document receiver",
    );
  const env = await runtimeEnvironment(service);
  if (action === "publisher" || action === "receiver") {
    const queues = [
      "papers-document-lms-events",
      "papers-document-lms-details",
    ].map(
      (name) => aws(["sqs", "get-queue-url", "--queue-name", name]).QueueUrl,
    );
    const topic = "arn:aws:sns:us-east-1:973042980684:papers-lms-events";
    const subscriptions = aws([
      "sns",
      "list-subscriptions-by-topic",
      "--topic-arn",
      topic,
    ]).Subscriptions;
    const names = ["papers-document-lms-events", "papers-document-lms-details"];
    for (let i = 0; i < names.length; i++) {
      const sub = subscriptions.find(
        (s) => s.Endpoint === `arn:aws:sqs:us-east-1:973042980684:${names[i]}`,
      );
      if (!sub) throw new Error("Required SNS subscription missing");
      const attrs = aws([
        "sns",
        "get-subscription-attributes",
        "--subscription-arn",
        sub.SubscriptionArn,
      ]).Attributes;
      const expected =
        i === 0 ? ["learning_log", "reference", "review"] : ["learning_detail"];
      const filter = JSON.parse(attrs.FilterPolicy ?? "{}");
      if (
        attrs.RawMessageDelivery !== "true" ||
        (attrs.FilterPolicyScope ?? "MessageAttributes") !==
          "MessageAttributes" ||
        Object.keys(filter).length !== 1 ||
        JSON.stringify([...(filter.message_type ?? [])].sort()) !==
          JSON.stringify(expected.sort())
      )
        throw new Error("Required SNS filter/raw configuration missing");
    }
    env.LMS_EVENTS_TOPIC_ARN = topic;
    env.DOCUMENT_LMS_LOG_QUEUE_URL = queues[0];
    env.DOCUMENT_LMS_DETAIL_QUEUE_URL = queues[1];
  }
  const app = service === "lms" ? "lms_api" : "document";
  const child = spawn(process.execPath, [`dist/${commands[service][action]}`], {
    cwd: fileURLToPath(new URL(`apps/${app}/`, root)),
    env,
    stdio: "inherit",
  });
  process.once("SIGINT", () => child.kill("SIGINT"));
  process.once("SIGTERM", () => child.kill("SIGTERM"));
  child.once("error", () => {
    console.error("Could not start service");
    process.exitCode = 1;
  });
  child.once("exit", (code, signal) => {
    process.exitCode = code ?? (signal ? 1 : 0);
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error(
      "AWS service preparation failed; check target, permissions, queue filters and private configuration",
    );
    process.exitCode = 1;
  });
