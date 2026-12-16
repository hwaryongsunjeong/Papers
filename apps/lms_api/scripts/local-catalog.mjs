// Local development only. Uses the existing owned Papers MySQL; never reads .env.
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, open } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const repo = resolve(import.meta.dirname, '../../..');
const container =
  process.env.PAPERS_LOCAL_MYSQL_CONTAINER ?? 'paperbird-local-mysql';
const children = [];
const user = 'lms_local_' + randomBytes(5).toString('hex');
let accountCreated = false,
  stopping = false;
function docker(args, input) {
  const result = spawnSync('docker', args, {
    input,
    encoding: 'utf8',
    timeout: 30_000,
  });
  if (result.status !== 0)
    throw new Error('Local Docker operation failed: ' + args[0]);
  return result.stdout.trim();
}
function sql(input) {
  return docker(
    [
      'exec',
      '-i',
      container,
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --default-character-set=utf8mb4 --protocol=socket -uroot --batch --skip-column-names',
    ],
    input,
  );
}
async function available(port) {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', () =>
      reject(new Error('Port already in use: ' + port)),
    );
    server.listen(port, '127.0.0.1', resolve);
  });
  await new Promise((resolve) => server.close(resolve));
}
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children)
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGTERM');
  if (accountCreated) {
    try {
      sql(`DROP USER IF EXISTS '${user}'@'%';`);
    } catch {
      console.error('Could not remove temporary LMS runtime account.');
    }
  }
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
async function main() {
  await available(4030);
  await available(3001);
  const labels = JSON.parse(
    docker(['inspect', '--format', '{{json .Config.Labels}}', container]),
  );
  if (
    labels?.['paperbird.local.runtime'] !== 'owned' &&
    labels?.['papers.local.runtime'] !== 'owned'
  )
    throw new Error('Refusing an unowned MySQL container');
  if (docker(['port', container, '3306/tcp']) !== '127.0.0.1:33071')
    throw new Error('Unexpected local MySQL port mapping');
  const directory = await mkdtemp(join(tmpdir(), 'papers-lms-catalog-'));
  const log = await open(join(directory, 'runtime.log'), 'wx', 0o600);
  try {
    if (
      sql(
        "SELECT SCHEMA_NAME FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='lms'",
      ) === 'lms'
    ) {
      const backup = await open(
        join(directory, 'lms-before-catalog.sql'),
        'wx',
        0o600,
      );
      try {
        const result = spawnSync(
          'docker',
          [
            'exec',
            container,
            'sh',
            '-c',
            'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump --protocol=socket -uroot --single-transaction --no-tablespaces lms',
          ],
          { stdio: ['ignore', backup.fd, log.fd], timeout: 60_000 },
        );
        if (result.status !== 0) throw new Error('LMS backup failed');
      } finally {
        await backup.close();
      }
    }
    const password = randomBytes(24).toString('hex');
    sql(
      `CREATE DATABASE IF NOT EXISTS lms CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci; CREATE USER '${user}'@'%' IDENTIFIED BY '${password}';`,
    );
    accountCreated = true;
    sql(
      `GRANT SELECT,INSERT,UPDATE,CREATE,ALTER,INDEX,REFERENCES ON lms.* TO '${user}'@'%';`,
    );
    const env = {
      ...process.env,
      LMS_DB_HOST: '127.0.0.1',
      LMS_DB_PORT: '33071',
      LMS_DB_NAME: 'lms',
      LMS_DB_USER: user,
      LMS_DB_PASSWORD: password,
      HOST: '127.0.0.1',
      PORT: '4030',
    };
    for (const script of ['migrate', 'seed', 'sync-reference-main']) {
      const result = spawnSync(
        process.execPath,
        [`apps/lms_api/dist/${script}.js`],
        { cwd: repo, env, stdio: ['ignore', log.fd, log.fd], timeout: 60_000 },
      );
      if (result.status !== 0)
        throw new Error(
          'LMS ' + script + ' failed; private diagnostics: ' + directory,
        );
    }
    sql(
      `REVOKE ALL PRIVILEGES ON lms.* FROM '${user}'@'%'; GRANT SELECT ON lms.* TO '${user}'@'%'; ${[
        'course_review',
        'review_request',
        'guardian_consent',
        'guardian_consent_history',
        'lms_reference_state',
        'learning_lock',
        'enrollment',
        'completion',
        'content_progress',
        'learning_log',
        'quiz_response',
        'lms_outbox',
      ]
        .map((table) => `GRANT INSERT,UPDATE ON lms.${table} TO '${user}'@'%';`)
        .join(' ')}`,
    );
    const api = spawn(process.execPath, ['apps/lms_api/dist/main.js'], {
      cwd: repo,
      env,
      stdio: ['ignore', log.fd, log.fd],
    });
    children.push(api);
    const web = spawn(
      process.execPath,
      [
        'node_modules/next/dist/bin/next',
        'dev',
        '-p',
        '3001',
        '-H',
        '127.0.0.1',
      ],
      {
        cwd: join(repo, 'apps/lms_web'),
        env: {
          ...process.env,
          LMS_API_URL: 'http://127.0.0.1:4030',
          NEXT_TELEMETRY_DISABLED: '1',
        },
        stdio: ['ignore', log.fd, log.fd],
      },
    );
    children.push(web);
    for (const child of children) {
      child.once('error', stop);
      child.once('exit', () => {
        if (!stopping) {
          console.error('LMS child stopped unexpectedly.');
          stop();
          process.exitCode = 1;
        }
      });
    }
    const deadline = Date.now() + 90_000;
    while (Date.now() < deadline && !stopping) {
      try {
        const results = await Promise.all([
          fetch('http://127.0.0.1:4030/health'),
          fetch('http://127.0.0.1:3001/api/catalog/tracks'),
        ]);
        if (results.every((r) => r.ok)) {
          console.log(
            'LMS ready: http://localhost:3001/courses (API :4030, scoped learning writer account)',
          );
          console.log('Private backup/log directory: ' + directory);
          return;
        }
      } catch {
        /* startup */
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error('LMS readiness timed out');
  } finally {
    await log.close();
  }
}
main().catch((error) => {
  console.error(error.message);
  stop();
  process.exitCode = 1;
});
