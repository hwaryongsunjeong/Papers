// Build authored Papers seed data. No Atlassian assets or runtime browser storage.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('../../../apps/papers_web/node_modules/typescript');
const root = path.resolve(__dirname, '../../papers_web/src');
const cache = new Map();
function load(name) {
  const file = path.resolve(root, name + '.ts');
  if (
    !file.startsWith(path.join(root, 'features') + path.sep) ||
    !file.includes(path.sep + 'model' + path.sep)
  )
    throw new Error('Invalid source path');
  if (cache.has(file)) return cache.get(file);
  const exports = {};
  cache.set(file, exports);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const run = vm.runInNewContext(
    '(function(require,exports){' + source + '\n})',
  );
  run((dep) => {
    if (!dep.startsWith('@/features/'))
      throw new Error('Unexpected runtime dependency ' + dep);
    return load(dep.slice(2));
  }, exports);
  return exports;
}
const { templateCatalog } = load('features/catalog/model/templateCatalog');
const { blocks, blockGroups, blockSamples } = load(
  'features/workspace/model/fixtures',
);
const { templateDocument, blockContent } = load(
  'features/editor/model/editorContent',
);
const templates = templateCatalog
  .filter((t) => t.usable !== false)
  .map((t) => ({
    key: t.id,
    name: t.name,
    description: t.description,
    category: t.kind,
    content: {
      schemaVersion: 1,
      blocks: templateDocument(t.id).sections.flatMap((s) => s.blocks),
    },
  }));
const reusable = blocks.map((name, i) => ({
  key: name,
  name,
  description: blockSamples[i] ?? '',
  category: blockGroups[i],
  content: { schemaVersion: 1, blocks: blockContent(name) },
}));
fs.writeFileSync(
  path.resolve(__dirname, '../catalog.json'),
  JSON.stringify({ templates, blocks: reusable }, null, 2) + '\n',
);
console.log(
  `Generated ${templates.length} user-selectable templates and ${reusable.length} blocks`,
);
