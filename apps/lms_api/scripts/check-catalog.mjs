// Disposable MySQL + actual HTTP. No .env, existing schema, or existing account is used.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import {
  lmsTracksSchema,
  lmsTrackDetailSchema,
  lmsCategoriesSchema,
  lmsErrorSchema,
} from '@papers/schemas';
const run = promisify(execFile);
const mysql = createRequire(import.meta.resolve('@papers/server'))(
  'mysql2/promise',
);
const cwd = fileURLToPath(new URL('..', import.meta.url));
const container = 'papers-lms-test-' + randomBytes(5).toString('hex');
const password = randomBytes(24).toString('hex');
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];
let db,
  browser,
  started = false;
async function exec(command, args, options = {}) {
  try {
    return await run(command, args, { timeout: 20_000, ...options });
  } catch (error) {
    if (command === 'node' && args[0] === 'dist/seed.js')
      console.error(String(error.stderr).split(password).join('[redacted]'));
    throw new Error(
      `${command} ${args[0]} failed (${error.code ?? 'timeout'})`,
    );
  }
}
async function wait(label, probe) {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    if (await probe()) return;
    await delay(1000);
  }
  throw new Error(label + ' readiness timed out');
}
async function port() {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const value = server.address().port;
  await new Promise((r) => server.close(r));
  return value;
}
function start(command, args, options) {
  const child = spawn(command, args, { ...options, stdio: 'ignore' });
  children.push(child);
  return child;
}
try {
  await exec(
    'docker',
    [
      'run',
      '-d',
      '--rm',
      '--name',
      container,
      '-p',
      '127.0.0.1::3306',
      '-e',
      'MYSQL_ROOT_PASSWORD=' + password,
      '-e',
      'MYSQL_DATABASE=lms_test',
      'mysql:8.4',
    ],
    { timeout: 120_000 },
  );
  started = true;
  const dbPort = Number(
    (await exec('docker', ['port', container, '3306/tcp'])).stdout
      .trim()
      .split(':')
      .at(-1),
  );
  await wait('MySQL', async () => {
    try {
      db = await mysql.createConnection({
        host: '127.0.0.1',
        port: dbPort,
        user: 'root',
        password,
        database: 'lms_test',
        allowPublicKeyRetrieval: true,
      });
      await db.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  });
  const apiPort = await port();
  const env = {
    ...process.env,
    LMS_DB_HOST: '127.0.0.1',
    LMS_DB_PORT: String(dbPort),
    LMS_DB_USER: 'root',
    LMS_DB_PASSWORD: password,
    LMS_DB_NAME: 'lms_test',
    PORT: String(apiPort),
  };
  await exec('node', ['dist/migrate.js'], { cwd, env });
  await exec('node', ['dist/migrate.js'], { cwd, env });
  await exec('node', ['dist/seed.js'], { cwd, env });
  await db.execute(
    "UPDATE track SET title=CONCAT(title,' [보존]') WHERE track_id='fraction-5'",
  );
  await exec('node', ['dist/seed.js'], { cwd, env });
  // Runtime uses a SELECT-only account in its own schema.
  await db.query("CREATE USER 'lms_reader'@'%' IDENTIFIED BY ?", [password]);
  await db.query("GRANT SELECT ON lms_test.* TO 'lms_reader'@'%'");
  const api = start('node', ['dist/main.js'], {
    cwd,
    env: { ...env, LMS_DB_USER: 'lms_reader' },
  });
  const base = `http://127.0.0.1:${apiPort}`;
  await wait('LMS API', async () => {
    try {
      return (await fetch(base + '/health')).ok;
    } catch {
      return false;
    }
  });
  async function get(path, status = 200) {
    const response = await fetch(base + path);
    assert.equal(response.status, status, path);
    const json = await response.json();
    if (status !== 200) lmsErrorSchema.parse(json);
    return json;
  }
  const categories = lmsCategoriesSchema.parse(
    await get('/v1/categories'),
  ).items;
  assert.equal(categories.length, 6);
  const list = lmsTracksSchema.parse(await get('/v1/tracks')).items;
  assert.equal(list.length, 6);
  assert.ok(
    list.find((t) => t.track_id === 'fraction-5').title.endsWith('[보존]'),
  );
  for (const t of list) {
    assert.deepEqual(
      { ...t.counts, video_sec: 0 },
      { sections: 2, videos: 4, quizzes: 2, questions: 10, video_sec: 0 },
    );
    assert.equal(t.review_count, 0);
    assert.equal(t.rating_average, null);
    const raw = await get('/v1/tracks/' + t.track_id);
    const detail = lmsTrackDetailSchema.parse(raw);
    assert.equal(detail.sections.length, 2);
    assert.deepEqual(
      detail.sections.map((s) => s.position),
      [1, 2],
    );
    assert.equal(
      detail.sections
        .flatMap((s) => s.contents)
        .reduce(
          (sum, c) => sum + (c.content_type === 'video' ? c.duration_sec : 0),
          0,
        ),
      t.counts.video_sec,
    );
    for (const s of detail.sections)
      assert.deepEqual(
        s.contents.map((c) => c.position),
        [1, 2, 3],
      );
    assert.ok(
      !/correct_choice_index|explanation|"prompt"|"choices"/.test(
        JSON.stringify(raw),
      ),
      'No answers or questions in public detail',
    );
  }
  for (const t of list) {
    for (const term of [t.title, t.instructor_name, t.tags[0]])
      assert.ok(
        (await get('/v1/tracks?q=' + encodeURIComponent(term))).items.some(
          (x) => x.track_id === t.track_id,
        ),
      );
  }
  const filtered = (await get('/v1/tracks?category_id=cat1&difficulty=basic'))
    .items;
  assert.ok(filtered.length > 0);
  assert.ok(
    filtered.every((t) => t.category_id === 'cat1' && t.difficulty === 'basic'),
  );
  for (const term of ['%', '_', "' OR 1=1 --", '없는강좌123'])
    assert.equal(
      (await get('/v1/tracks?q=' + encodeURIComponent(term))).items.length,
      0,
    );
  assert.equal((await get('/v1/tracks?category_id=missing')).items.length, 0);
  await get('/v1/tracks/absent', 404);
  await get('/v1/tracks?difficulty=wrong', 400);
  await get('/v1/tracks?q=a&q=b', 400);
  await get('/v1/tracks?q=' + 'x'.repeat(201), 400);
  await assert.rejects(
    db.execute(
      "INSERT INTO section(section_id,track_id,title,position) VALUES ('bad','fraction-5','bad',1)",
    ),
  );
  const [[otherSection]] = await db.query(
    "SELECT section_id FROM section WHERE track_id<>'fraction-5' LIMIT 1",
  );
  await assert.rejects(
    db.execute(
      "INSERT INTO content(content_id,content_type,track_id,section_id,position,title,duration_sec,difficulty,track_name) VALUES ('bad','video','fraction-5',?,10,'bad',10,'basic','bad')",
      [otherSection.section_id],
    ),
  );
  console.log(
    'PASS: MySQL migration/seed reruns, preserved data, SELECT-only API, catalog counts/order, search/filter, input errors, no answer exposure, DB constraints',
  );
  if (process.env.LMS_TEST_PLAYWRIGHT_MODULE) {
    const { chromium } = await import(process.env.LMS_TEST_PLAYWRIGHT_MODULE);
    const webPort = await port();
    const origin = `http://127.0.0.1:${webPort}`;
    const webDir = fileURLToPath(new URL('../../lms_web', import.meta.url));
    start(
      'node',
      [
        'node_modules/next/dist/bin/next',
        'dev',
        '-p',
        String(webPort),
        '-H',
        '127.0.0.1',
      ],
      {
        cwd: webDir,
        env: {
          ...process.env,
          LMS_API_URL: base,
          NEXT_TELEMETRY_DISABLED: '1',
        },
      },
    );
    await wait('LMS web', async () => {
      try {
        return (await fetch(origin + '/api/catalog/tracks')).ok;
      } catch {
        return false;
      }
    });
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await page.goto(origin + '/courses', {
      waitUntil: 'domcontentloaded',
      timeout: 180_000,
    });
    await page.getByRole('status').filter({ hasText: '강좌 6개' }).waitFor();
    await page.getByRole('button', { name: '수학', exact: true }).click();
    await page.getByLabel('난이도', { exact: true }).selectOption('basic');
    await page.getByRole('link').filter({ hasText: '[보존]' }).click();
    await page
      .getByRole('heading', { level: 1 })
      .filter({ hasText: '[보존]' })
      .waitFor();
    await page
      .getByRole('heading', { name: '커리큘럼', exact: true })
      .waitFor();
    await page.reload();
    await page
      .getByRole('heading', { level: 1 })
      .filter({ hasText: '[보존]' })
      .waitFor();
    await page.goBack();
    await page.waitForURL(/category_id=cat1/);
    assert.ok(page.url().includes('difficulty=basic'), page.url());
    await page.goto(origin + '/courses?q=' + encodeURIComponent('없는강좌123'));
    await page
      .getByText('조건에 맞는 강좌가 없어요.', { exact: false })
      .waitFor();
    await page.goto(origin + '/courses/absent');
    await page
      .getByRole('heading', { name: '강좌를 찾을 수 없어요' })
      .waitFor();
    await page.getByRole('link', { name: '강좌 목록으로' }).click();
    await page.getByRole('status').filter({ hasText: '강좌 6개' }).waitFor();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    // A real stopped upstream must produce proxy 503 and a retryable screen, not demo data.
    api.kill('SIGTERM');
    await new Promise((resolve) => api.once('exit', resolve));
    await page.reload();
    await page.getByRole('button', { name: '다시 연결' }).waitFor();
    start('node', ['dist/main.js'], {
      cwd,
      env: { ...env, LMS_DB_USER: 'lms_reader' },
    });
    await wait('LMS recovery', async () => {
      try {
        return (await fetch(base + '/health')).ok;
      } catch {
        return false;
      }
    });
    await page.getByRole('button', { name: '다시 연결' }).click();
    await page.getByRole('status').filter({ hasText: '강좌 6개' }).waitFor();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('link').filter({ hasText: '[보존]' }).click();
    await page
      .getByRole('heading', { name: '커리큘럼', exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
    console.log(
      'PASS: Chrome mobile/desktop API catalog, filters, detail, reload/back, empty/404, stopped-server retry recovery, no overflow/page errors',
    );
  }
} catch (error) {
  console.error(String(error).split(password).join('[redacted]'));
  process.exitCode = 1;
} finally {
  await browser?.close();
  for (const child of children.reverse())
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((r) => child.once('exit', r)),
        delay(10_000),
      ]);
    }
  await db?.end();
  if (started) await exec('docker', ['stop', container], { timeout: 60_000 });
}
