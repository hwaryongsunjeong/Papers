// Generates the initial v2 snapshot before migration rollout. Never rewrite an applied migration.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { createLibraryItemSchema } from '@papers/schemas';
const require = createRequire(
  new URL('../../papers_web/package.json', import.meta.url),
);
const ts = require('typescript');
const source = await readFile(
  new URL(
    '../../papers_web/src/features/catalog/utils/educationSeed.ts',
    import.meta.url,
  ),
  'utf8',
);
const exports = {};
new Function(
  'exports',
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(exports);
const items = [
  ...exports.educationTemplates.map((t) => ({
    item_type: 'template',
    name: t.name,
    scope: { 공통: 'common', 서비스팀: 'service', LAB팀: 'lab' }[t.scope],
    description: t.description,
    category_label: '기본 양식',
    content_blocks: exports.educationTemplateContent(t.id),
  })),
  ...exports.educationBlocks.map((b) => ({
    item_type: 'block',
    name: b.name,
    scope: 'common',
    description: b.description,
    category_label: b.group,
    content_blocks: b.content(),
  })),
].map((item) => createLibraryItemSchema.parse(item));
const quote = (value) =>
  'CONVERT(0x' + Buffer.from(value).toString('hex') + ' USING utf8mb4)';
const sql = items
  .map(
    (i) =>
      'INSERT INTO library_item(item_type,name,scope,description,category_label,content_blocks,readonly) VALUES (' +
      [
        i.item_type,
        i.name,
        i.scope,
        i.description,
        i.category_label,
        JSON.stringify(i.content_blocks),
      ]
        .map(quote)
        .join(',') +
      ',TRUE);',
  )
  .join('\n');
await writeFile(
  new URL('../migrations-v2/005_library_defaults.sql', import.meta.url),
  '-- DEFAULT: v8 LMS template and block seeds, copied from educationSeed.ts.\n' +
    sql +
    '\n',
);
console.log('Validated and generated ' + items.length + ' library defaults.');
