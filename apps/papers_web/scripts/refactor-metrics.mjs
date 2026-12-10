#!/usr/bin/env node
// 웹 기반 공사(papers_web_refactor_plan) 전후 비교용 측정 스크립트.
// 실행: node apps/papers_web/scripts/refactor-metrics.mjs [--css-imports]
// 소스를 읽기만 하며 파일을 바꾸지 않는다.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src', import.meta.url));

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const files = walk(root);
const rel = (path) => relative(root, path);
const read = (path) => readFileSync(path, 'utf8');
// 주석 줄은 빼고 센다(설명 문장 속 'as T' 같은 단어 제외).
const withoutComments = (path) =>
  read(path)
    .split('\n')
    .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n');
const lines = (text) => text.split('\n').length;
const isTest = (path) => /\.test\.tsx?$/.test(path);
const code = files.filter((p) => /\.(ts|tsx)$/.test(p) && !isTest(p));
const tsx = code.filter((p) => p.endsWith('.tsx'));
const css = files.filter((p) => p.endsWith('.css'));

const count = (pattern, list = code) => {
  let total = 0;
  let inFiles = 0;
  for (const path of list) {
    const found = withoutComments(path).match(pattern)?.length ?? 0;
    total += found;
    if (found) inFiles += 1;
  }
  return { total, inFiles };
};

// Tailwind pb-2/pb-px 및 --pb-* 변수는 제외하고 기존 pb- 클래스만 센다(저장소 키 'pb-ui-' 같은 문자열은 제외).
const classCount = (list) => {
  let total = 0;
  let inFiles = 0;
  for (const path of list) {
    const text = read(path);
    const spots = [
      ...text.matchAll(/className=(?:"[^"]*"|\{[^}]*\})/g),
      ...text.matchAll(/\b(?:cn|cva)\(([^)]*)\)/g),
    ];
    const found = spots.reduce(
      (sum, [spot]) =>
        sum +
        (spot.match(/(?<![\w-])pb-(?!px\b)[a-z][a-z0-9-]*/g)?.length ?? 0),
      0,
    );
    total += found;
    if (found) inFiles += 1;
  }
  return { total, inFiles };
};

const cssLines = css.reduce((sum, path) => sum + lines(read(path)), 0);
const bigComponents = tsx
  .map((path) => ({ path: rel(path), lines: lines(read(path)) }))
  .filter((item) => item.lines > 300)
  .sort((a, b) => b.lines - a.lines);

const metrics = [
  ['CSS 파일', `${css.length}개 / ${cssLines}줄`],
  ['JSX의 pb- 클래스 문자열', classCount(tsx)],
  ['300줄 초과 컴포넌트(.tsx)', `${bigComponents.length}개`],
  ['useState', count(/\buseState\b(?=[<(])/g)],
  ['useReducer', count(/\buseReducer\b(?=[<(])/g)],
  ['useQuery·useInfiniteQuery', count(/\buse(?:Infinite)?Query\b(?=[<(])/g)],
  ['useMutation·useApiMutation', count(/\buse(?:Api)?Mutation\b(?=[<(])/g)],
  ['await api(', count(/await api(?:<[^>]*>)?\(/g)],
  [
    'localStorage·sessionStorage 직접 접근',
    count(/\b(?:local|session)Storage\b/g),
  ],
  ['createContext', count(/\bcreateContext\b(?=[<(])/g)],
  ['useSyncExternalStore', count(/\buseSyncExternalStore\b(?=\()/g)],
  ['as T 단언(api 클라이언트)', count(/\bas T\b/g)],
];

const fmt = (value) =>
  typeof value === 'string'
    ? value
    : `${value.total}회 (${value.inFiles}개 파일)`;

console.log('| 항목 | 값 |\n| --- | --- |');
for (const [name, value] of metrics) console.log(`| ${name} | ${fmt(value)} |`);
console.log('\n300줄 초과 컴포넌트:');
for (const item of bigComponents)
  console.log(`- ${item.path} (${item.lines}줄)`);

if (process.argv.includes('--css-imports')) {
  console.log('\n| CSS 파일 | 줄 수 | 불러오는 곳 |\n| --- | --- | --- |');
  for (const path of css.sort()) {
    const name = relative(join(root, 'styles'), path);
    const importers = files
      .filter((p) => /\.(ts|tsx|css)$/.test(p) && p !== path)
      .filter((p) => {
        const text = read(p);
        return (
          text.includes(`styles/${name}'`) ||
          text.includes(`@import './${name}'`)
        );
      })
      .map(rel);
    console.log(
      `| ${name} | ${lines(read(path))} | ${importers.join(', ') || '(전역·없음)'} |`,
    );
  }
}
