// Local-only MySQL runtime. Credentials are generated in memory and never printed.
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { createServer } from 'node:net';
const repo = resolve(import.meta.dirname, '../../..');
const container = 'papers-local-mysql';
const marker = 'papers.local.runtime';
const children = [];
const secret = () => randomBytes(32).toString('hex');
const command = (args, options = {}) => {
  const r = spawnSync('docker', args, { encoding: 'utf8', ...options });
  if (r.status !== 0)
    throw new Error('Local Docker operation failed: ' + args[0]);
  return r.stdout?.trim() ?? '';
};
const sql = (input) =>
  command(
    [
      'exec',
      '-i',
      container,
      'sh',
      '-c',
      'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql --protocol=socket -uroot',
    ],
    { input },
  );
async function available(port) {
  await new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', () =>
      reject(
        new Error(
          `Port ${port} is already in use; stop the existing service first`,
        ),
      ),
    );
    s.listen(port, '127.0.0.1', () => s.close(resolve));
  });
}
async function run(service, script, env) {
  await new Promise((resolve, reject) => {
    const args = ['--filter', '@papers/' + service, script];
    if (
      service === 'document' &&
      script === 'seed' &&
      process.argv.includes('--refresh-system-catalog')
    )
      args.push('--refresh-system');
    const child = spawn('pnpm', args, {
      cwd: repo,
      env: { ...process.env, ...env },
      stdio: 'inherit',
    });
    children.push(child);
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(service + ' ' + script + ' failed')),
    );
  });
}
function launch(service, env) {
  const child = spawn(
    process.execPath,
    [resolve(repo, 'apps', service, 'dist/main.js')],
    { cwd: repo, env: { ...process.env, ...env }, stdio: 'inherit' },
  );
  children.push(child);
  child.once('exit', (code) => {
    if (code && !stopping) {
      console.error(service + ' stopped');
      stop();
      process.exitCode = 1;
    }
  });
}
let stopping = false;
function stop() {
  stopping = true;
  for (const child of children)
    if (child.exitCode === null) child.kill('SIGTERM');
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
try {
  await available(4010);
  await available(4020);
  await available(4030);
  const found = spawnSync(
    'docker',
    [
      'container',
      'inspect',
      '--format',
      `{{index .Config.Labels "${marker}"}}`,
      container,
    ],
    { encoding: 'utf8' },
  );
  if (found.status === 0) {
    if (found.stdout.trim() !== 'owned')
      throw new Error('Container name belongs to another runtime');
    command(['start', container]);
  } else {
    const rootPassword = secret();
    command(
      [
        'run',
        '-d',
        '--name',
        container,
        '--label',
        marker + '=owned',
        '-p',
        '127.0.0.1:33071:3306',
        '-e',
        'MYSQL_ROOT_PASSWORD',
        'mysql:8.4',
      ],
      { env: { ...process.env, MYSQL_ROOT_PASSWORD: rootPassword } },
    );
  }
  console.log(
    'Preparing isolated local MySQL; existing team databases are untouched',
  );
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try {
      sql('SELECT 1;');
      ready = true;
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  if (!ready) throw new Error('MySQL did not become ready');
  const identityPassword = secret(),
    documentPassword = secret();
  sql(`CREATE DATABASE IF NOT EXISTS identity CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS document CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER IF NOT EXISTS 'papers_identity'@'%' IDENTIFIED BY '${identityPassword}';
ALTER USER 'papers_identity'@'%' IDENTIFIED BY '${identityPassword}';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,REFERENCES ON identity.* TO 'papers_identity'@'%';
CREATE USER IF NOT EXISTS 'papers_document'@'%' IDENTIFIED BY '${documentPassword}';
ALTER USER 'papers_document'@'%' IDENTIFIED BY '${documentPassword}';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE,ALTER,INDEX,REFERENCES ON document.* TO 'papers_document'@'%';`);
  const env = {
    NODE_ENV: 'development',
    IDENTITY_API_MODE: 'legacy',
    DOCUMENT_API_MODE: 'legacy',
    PB_LOCAL_MAILBOX: '1',
    EMAIL_VERIFICATION_HMAC_KEY: secret(),
    WEB_ORIGIN: 'http://localhost:3960',
    IDENTITY_URL: 'http://127.0.0.1:4010',
    IDENTITY_DB_HOST: '127.0.0.1',
    IDENTITY_DB_PORT: '33071',
    IDENTITY_DB_NAME: 'identity',
    IDENTITY_DB_USER: 'papers_identity',
    IDENTITY_DB_PASSWORD: identityPassword,
    DOCUMENT_DB_HOST: '127.0.0.1',
    DOCUMENT_DB_PORT: '33071',
    DOCUMENT_DB_NAME: 'document',
    DOCUMENT_DB_USER: 'papers_document',
    DOCUMENT_DB_PASSWORD: documentPassword,
  };
  await run('identity', 'migrate', env);
  await run('document', 'migrate', env);
  await run('document', 'seed', env);
  launch('identity', { ...env, PORT: '4010' });
  launch('document', { ...env, PORT: '4020' });
  console.log(
    'Local Identity :4010 / Document :4020 / development mailbox http://127.0.0.1:4030 started. MySQL data remains in the owned container when these processes stop.',
  );
} catch (error) {
  stop();
  console.error(
    error instanceof Error ? error.message : 'Local runtime failed',
  );
  process.exitCode = 1;
}
