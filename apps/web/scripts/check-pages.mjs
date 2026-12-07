// Uses a fresh browser context; checks catalog URLs, viewport overflow and runtime errors.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const ts = require('typescript');
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const source = fs.readFileSync(
  fileURLToPath(
    new URL('../src/app/(internal)/pages/catalog.ts', import.meta.url),
  ),
  'utf8',
);
const exp = {};
vm.runInNewContext(
  ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  { exports: exp },
);
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  let count = 0;
  const failures = [];
  try {
    for (const width of [1920, 390, 320]) {
      const p = await b.newPage({
        viewport: { width, height: 1080 },
        reducedMotion: 'reduce',
      });
      p.setDefaultTimeout(7000);
      let errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      for (const [, , path] of exp.pages) {
        errors = [];
        try {
          const response = await p.goto('http://localhost:3960' + path, {
            waitUntil: 'networkidle',
            timeout: 20000,
          });
          const expected =
            path.includes('not-found') || path.includes('missing') ? 404 : 200;
          assert.equal(response.status(), expected);
          const dimensions = await p.evaluate(() => ({
            viewport: innerWidth,
            width: document.documentElement.scrollWidth,
          }));
          assert.ok(
            dimensions.width <= width + 1,
            `overflow ${dimensions.width}/${width}`,
          );
          assert.equal(errors.length, 0, errors.join('; '));
          count++;
        } catch (e) {
          failures.push({ width, path, error: e.message });
        }
      }
      await p.close();
      console.log('Width', width, 'complete');
    }
    console.log(JSON.stringify({ passed: count, failures }, null, 2));
    assert.equal(failures.length, 0);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
