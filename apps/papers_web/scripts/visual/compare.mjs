import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import {
  PNG,
  pixelmatch,
  output,
  readJSON,
  writeJSON,
} from './environment.mjs';
import { removedRoutes, intentionalRoutes } from './cases.mjs';
const phase = process.argv[2] || 'after';
const dir = `${output}/${phase}`,
  diffDir = `${output}/diff-${phase}`;
mkdirSync(diffDir, { recursive: true });
const manifest = readJSON(`${output}/before/manifest.json`).concat(
  existsSync(`${output}/before/flows-manifest.json`)
    ? readJSON(`${output}/before/flows-manifest.json`)
    : [],
);
const selected = process.env.PAPERS_VISUAL_CASES?.split(',');
const results = [];
for (const item of manifest) {
  if (selected && !selected.some((s) => item.key.startsWith(s))) continue;
  const before = `${output}/before/${item.key}`,
    after = `${dir}/${item.key}`;
  if (
    phase === 'after' &&
    removedRoutes.includes(item.url) &&
    item.state !== 'initial'
  )
    continue;
  if (!existsSync(`${after}.png`)) {
    results.push({ ...item, missing: true });
    continue;
  }
  const a = PNG.sync.read(readFileSync(`${before}.png`)),
    b = PNG.sync.read(readFileSync(`${after}.png`));
  let pixels = 0,
    maxDelta = 0;
  const diff = new PNG({ width: a.width, height: a.height });
  if (a.width !== b.width || a.height !== b.height) pixels = a.width * a.height;
  else
    for (let i = 0; i < a.data.length; i += 4) {
      let delta = 0;
      for (let j = 0; j < 4; j++)
        delta = Math.max(delta, Math.abs(a.data[i + j] - b.data[i + j]));
      maxDelta = Math.max(maxDelta, delta);
      if (delta) {
        pixels++;
        diff.data[i] = 238;
        diff.data[i + 1] = 36;
        diff.data[i + 2] = 81;
        diff.data[i + 3] = 255;
      } else {
        const gray = Math.round(
          (a.data[i] + a.data[i + 1] + a.data[i + 2]) / 3,
        );
        diff.data[i] =
          diff.data[i + 1] =
          diff.data[i + 2] =
            Math.round(gray * 0.25 + 255 * 0.75);
        diff.data[i + 3] = 255;
      }
    }
  const meaningfulPixels =
    a.width === b.width && a.height === b.height
      ? pixelmatch(a.data, b.data, null, a.width, a.height, {
          threshold: 0,
          includeAA: false,
        })
      : pixels;
  const old = readJSON(`${before}.json`),
    next = readJSON(`${after}.json`);
  const controlsEqual =
    JSON.stringify(old.controls) === JSON.stringify(next.controls);
  if (pixels) writeFileSync(`${diffDir}/${item.key}.png`, PNG.sync.write(diff));
  results.push({
    ...item,
    pixels,
    meaningfulPixels,
    maxDelta,
    controlsEqual,
    intentional: phase === 'after' && intentionalRoutes.includes(item.url),
  });
}
const changed = results.filter(
    (r) => r.missing || r.meaningfulPixels || !r.controlsEqual,
  ),
  unexpected = changed.filter((r) => !r.intentional);
writeJSON(`${output}/comparison-${phase}.json`, {
  total: results.length,
  identical: results.length - changed.length,
  changed: changed.length,
  unexpected: unexpected.length,
  results,
});
const escape = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
writeFileSync(
  `${output}/comparison-${phase}.html`,
  `<!doctype html><meta charset="utf-8"><title>Papers 화면 비교</title><style>body{font:14px system-ui;margin:24px;background:#faf8f6}article{margin:24px 0;padding:16px;background:white;border:1px solid #ddd;border-radius:12px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}img{width:100%;border:1px solid #eee}h1{font-size:24px}summary{cursor:pointer}code{font-size:12px}a{color:#7a1f2e}</style><h1>Papers 화면 비교 · ${escape(phase)}</h1><p>${results.length}개 기록 / 동일 ${results.length - changed.length} / 차이 ${changed.length} / 검토 대상 ${unexpected.length}</p>${changed.map((r) => `<article><details><summary>${escape(r.key)} · ${escape(r.url)} · ${r.missing ? '기록 누락' : r.pixels + 'px 차이'} · 요소 ${r.controlsEqual ? '동일' : '차이'} ${r.intentional ? '(삭제 관련 변경)' : ''}</summary><section>${['before', phase, `diff-${phase}`].map((p) => `<div><p>${p}</p><a href="${p}/${r.key}.png"><img loading="lazy" src="${p}/${r.key}.png"></a></div>`).join('')}</section></details></article>`).join('')}`,
);
console.log(
  JSON.stringify(
    {
      total: results.length,
      identical: results.length - changed.length,
      changed: changed.length,
      unexpected: unexpected.length,
      examples: unexpected.slice(0, 20),
    },
    null,
    2,
  ),
);
if (unexpected.length) process.exitCode = 1;
