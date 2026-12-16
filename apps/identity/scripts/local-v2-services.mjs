// Local runtime only. Existing v1 data and DB accounts are preserved.
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, open, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const repo = resolve(import.meta.dirname, '../../..');
const container =
  process.env.PAPERS_LOCAL_MYSQL_CONTAINER ?? 'paperbird-local-mysql';
const children = [];
let stopping = false;
function stop() {
  stopping = true;
  for (const child of children)
    if (child.exitCode === null) child.kill('SIGTERM');
}
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8' });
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
function run(script, env, logFd) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script], {
      cwd: repo,
      env,
      stdio: ['ignore', logFd, logFd],
    });
    child.once('error', () => reject(new Error('Could not start ' + script)));
    child.once('exit', (code) =>
      code === 0 ? resolve() : reject(new Error('Failed: ' + script)),
    );
  });
}
async function ready(url, expected) {
  for (let i = 0; i < 90; i++) {
    if (stopping) throw new Error('Runtime stopped');
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (response.status === expected) return;
    } catch {
      /* service is starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error('Service readiness timed out');
}
function launch(args, cwd, env, fd) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ['ignore', fd, fd],
  });
  children.push(child);
  child.once('error', () => {
    stop();
    process.exitCode = 1;
  });
  child.once('exit', (code) => {
    if (!stopping) {
      console.error('Local service stopped: ' + code);
      stop();
      process.exitCode = 1;
    }
  });
  return child;
}
try {
  await available(4010);
  await available(4011);
  await available(4020);
  await available(3960);
  const labels = JSON.parse(
    docker(['inspect', '--format', '{{json .Config.Labels}}', container]),
  );
  if (
    labels?.['paperbird.local.runtime'] !== 'owned' &&
    labels?.['papers.local.runtime'] !== 'owned'
  )
    throw new Error('Container is not a Papers local runtime');
  const mappedPort = docker(['port', container, '3306/tcp']);
  if (mappedPort !== '127.0.0.1:33071')
    throw new Error('Unexpected local MySQL port binding');

  const directory = await mkdtemp(join(tmpdir(), 'papers-identity-v2-'));
  console.log('Local runtime directory: ' + directory);
  const log = await open(join(directory, 'runtime.log'), 'wx', 0o600);
  const backupPath = join(directory, 'identity-before-v2.sql');
  const backup = await open(backupPath, 'wx', 0o600);
  const dump = spawnSync(
    'docker',
    [
      'exec',
      container,
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump --protocol=socket -uroot --single-transaction --no-tablespaces identity',
    ],
    { stdio: ['ignore', backup.fd, log.fd] },
  );
  await backup.close();
  if (dump.status !== 0) throw new Error('Local Identity backup failed');
  const documentBackup = await open(
    join(directory, 'document-before-v2.sql'),
    'wx',
    0o600,
  );
  const documentDump = spawnSync(
    'docker',
    [
      'exec',
      container,
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump --protocol=socket -uroot --single-transaction --no-tablespaces document',
    ],
    { stdio: ['ignore', documentBackup.fd, log.fd] },
  );
  await documentBackup.close();
  if (documentDump.status !== 0)
    throw new Error('Local Document backup failed');
  const legacyCounts = sql(
    'SELECT (SELECT COUNT(*) FROM identity.users),(SELECT COUNT(*) FROM identity.companies),(SELECT COUNT(*) FROM identity.sessions);',
  );

  const dbPassword = randomBytes(32).toString('hex');
  sql(`CREATE USER IF NOT EXISTS 'papers_identity_v2_local'@'%' IDENTIFIED BY '${dbPassword}';
ALTER USER 'papers_identity_v2_local'@'%' IDENTIFIED BY '${dbPassword}';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,REFERENCES ON identity.* TO 'papers_identity_v2_local'@'%';`);
  // A generated local-only key persists across restarts; never print its contents.
  const hmacPath = join(tmpdir(), 'papers-identity-v2-hmac.key');
  try {
    await writeFile(hmacPath, randomBytes(32).toString('hex'), {
      mode: 0o600,
      flag: 'wx',
    });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const hmacKey = await readFile(hmacPath, 'utf8');
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    IDENTITY_API_MODE: 'v2',
    IDENTITY_INTERNAL_DEV_MODE: 'loopback',
    IDENTITY_INTERNAL_DEV_PORT: '4011',
    IDENTITY_IDEMPOTENCY_HMAC_KEY: hmacKey,
    HOST: '127.0.0.1',
    PORT: '4010',
    WEB_ORIGIN: 'http://localhost:3960',
    IDENTITY_DB_HOST: '127.0.0.1',
    IDENTITY_DB_PORT: '33071',
    IDENTITY_DB_NAME: 'identity',
    IDENTITY_DB_USER: 'papers_identity_v2_local',
    IDENTITY_DB_PASSWORD: dbPassword,
  };
  await run('apps/identity/dist/migrate-v2.js', env, log.fd);
  console.log('Identity v2 migration applied.');
  const existing = sql(
    "SELECT login_id FROM identity.app_user WHERE role='ADMIN' AND is_active=1;",
  );
  const loginId = existing || 'admin@papers.local';
  let password;
  let credentialPath;
  if (!existing) {
    password = randomBytes(6).toString('base64url') + 'Aa1!';
    credentialPath = join(directory, 'administrator.txt');
    // Make the one-time credential available to the local user before seeding.
    await writeFile(
      credentialPath,
      `Papers 로컬 v2 관리자\nURL: http://localhost:3960/login\n아이디: ${loginId}\n임시 비밀번호: ${password}\n첫 로그인 후 비밀번호를 변경하세요.\n`,
      { mode: 0o600, flag: 'wx' },
    );
    await run(
      'apps/identity/dist/seed-v2.js',
      {
        ...env,
        IDENTITY_ADMIN_LOGIN_ID: loginId,
        IDENTITY_ADMIN_PASSWORD: password,
      },
      log.fd,
    );
    console.log(
      'Local administrator seeded; temporary password was not logged.',
    );
  }
  assert.equal(
    sql(
      'SELECT (SELECT COUNT(*) FROM identity.users),(SELECT COUNT(*) FROM identity.companies),(SELECT COUNT(*) FROM identity.sessions);',
    ),
    legacyCounts,
  );
  // Runtime no longer needs DDL privileges; later launches temporarily grant them again.
  sql(
    "REVOKE CREATE,ALTER,INDEX,REFERENCES ON identity.* FROM 'papers_identity_v2_local'@'%';",
  );
  const documentPassword = randomBytes(32).toString('hex');
  sql(`CREATE USER IF NOT EXISTS 'papers_document_v2_local'@'%' IDENTIFIED BY '${documentPassword}';
ALTER USER 'papers_document_v2_local'@'%' IDENTIFIED BY '${documentPassword}';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,REFERENCES ON document.* TO 'papers_document_v2_local'@'%';`);
  const documentEnv = {
    ...process.env,
    NODE_ENV: 'development',
    DOCUMENT_API_MODE: 'v2',
    HOST: '127.0.0.1',
    PORT: '4020',
    WEB_ORIGIN: 'http://localhost:3960',
    IDENTITY_URL: 'http://127.0.0.1:4010',
    IDENTITY_INTERNAL_URL: 'http://127.0.0.1:4011',
    DOCUMENT_DB_HOST: '127.0.0.1',
    DOCUMENT_DB_PORT: '33071',
    DOCUMENT_DB_NAME: 'document',
    DOCUMENT_DB_USER: 'papers_document_v2_local',
    DOCUMENT_DB_PASSWORD: documentPassword,
  };
  try {
    await run('apps/document/dist/migrate-v2.js', documentEnv, log.fd);
  } finally {
    sql(
      "REVOKE CREATE,ALTER,INDEX,REFERENCES ON document.* FROM 'papers_document_v2_local'@'%';",
    );
  }
  console.log('Document v2 migration applied.');
  launch(['apps/identity/dist/main.js'], repo, env, log.fd);
  await ready('http://127.0.0.1:4010/v2/auth/me', 401);
  launch(['apps/document/dist/main.js'], repo, documentEnv, log.fd);
  await ready('http://127.0.0.1:4020/v2/documents', 401);
  const webRoot = resolve(repo, 'apps/papers_web');
  const require = createRequire(join(webRoot, 'package.json'));
  launch(
    [
      require.resolve('next/dist/bin/next'),
      'dev',
      '--hostname',
      'localhost',
      '--port',
      '3960',
    ],
    webRoot,
    {
      ...process.env,
      NODE_ENV: 'development',
      NEXT_PUBLIC_IDENTITY_API_MODE: 'v2',
      NEXT_PUBLIC_IDENTITY_API_URL: 'http://localhost:4010',
      NEXT_PUBLIC_DOCUMENT_API_URL: 'http://localhost:4020',
    },
    log.fd,
  );
  await ready('http://localhost:3960/login', 200);

  if (password && process.env.AUTH_TEST_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(
      pathToFileURL(process.env.AUTH_TEST_PLAYWRIGHT_MODULE).href
    );
    const browser = await chromium.launch({
      headless: true,
      channel: 'chrome',
    });
    try {
      const context = await browser.newContext({
        viewport: { width: 1600, height: 1000 },
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('http://localhost:3960/login');
      await page.locator('[name=email]').fill(loginId);
      await page.locator('[name=password]').fill(password);
      const loginResponse = page.waitForResponse(
        (response) =>
          response.url().endsWith('/v2/auth/login') &&
          response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: '로그인', exact: true }).click();
      assert.equal((await loginResponse).status(), 200);
      await page.waitForURL('**/change-password');
      await page.locator('[name=current_password]').waitFor();
      await page.reload();
      await page.locator('[name=current_password]').waitFor();
      assert.deepEqual(errors, []);
      // Leave the user's temporary password unchanged. Revoke only this verification session.
      await page.getByRole('button', { name: '로그아웃', exact: true }).click();
      await page.waitForURL('**/login');
      console.log(
        'PASS: browser login 200, mandatory password change, session reload, logout.',
      );
    } finally {
      await browser.close();
    }
  }
  console.log(
    'Local v2 ready: http://localhost:3960/login / Identity :4010 / Document :4020',
  );
  console.log(
    'Administrator: ' +
      loginId +
      (existing
        ? ' (existing account preserved)'
        : ' (password change required)'),
  );
  if (credentialPath)
    console.log('Private initial credential file: ' + credentialPath);
  console.log('Private backup: ' + backupPath);
  console.log('Runtime logs: ' + join(directory, 'runtime.log'));
  console.log(
    'Legacy row counts unchanged. Stop this launcher to stop web/API; DB data remains.',
  );
  await log.close();
} catch (error) {
  stop();
  console.error(
    error instanceof Error ? error.message : 'Local v2 startup failed',
  );
  process.exitCode = 1;
}
