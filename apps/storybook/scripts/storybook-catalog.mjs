// Derive the catalog from exported React components, excluding Next routes and tests.
import ts from 'typescript';
import { mkdirSync, readdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { resolve, relative } from 'node:path';
const components = [];
function scan(dir, lms) {
  const cfg = ts.readConfigFile(
    resolve(dir, 'tsconfig.json'),
    ts.sys.readFile,
  ).config;
  // Resolve each app's @/* paths relative to its own tsconfig, not Storybook's cwd.
  const { options } = ts.parseJsonConfigFileContent(cfg, ts.sys, dir);
  const files = readdirSync(resolve(dir, 'src'), { recursive: true })
    .filter((f) =>
      lms
        ? /^components\/.+\.tsx$/.test(f) && !f.endsWith('.test.tsx')
        : /^(components\/common|features|providers)\/.+\.tsx$/.test(f) &&
          !f.endsWith('.test.tsx'),
    )
    .sort();
  const program = ts.createProgram(
    readdirSync(resolve(dir, 'src'), { recursive: true })
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'))
      .map((f) => resolve(dir, 'src', f)),
    options,
  );
  const checker = program.getTypeChecker();
  // Match real JSX references by symbol, including aliased imports and barrel exports.
  const usages = new Map();
  const children = new Map();
  const exported = new Set();
  for (const source of program.getSourceFiles()) {
    if (!source.symbol || source.isDeclarationFile) continue;
    for (const entry of checker.getExportsOfModule(source.symbol)) {
      if (entry.valueDeclaration) exported.add(entry.valueDeclaration);
    }
  }
  for (const source of program.getSourceFiles()) {
    const path = relative(resolve(dir, 'src'), source.fileName);
    if (
      path.startsWith('..') ||
      !path.endsWith('.tsx') ||
      path.includes('.test.')
    )
      continue;
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        let symbol = checker.getSymbolAtLocation(node.tagName);
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
          symbol = checker.getAliasedSymbol(symbol);
        if (symbol?.valueDeclaration) {
          const key = symbol.valueDeclaration;
          if (
            key.getSourceFile() === source &&
            !exported.has(key) &&
            /^[A-Z]/.test(symbol.name)
          ) {
            const owner = ts.findAncestor(
              node,
              (parent) =>
                ts.isFunctionDeclaration(parent) ||
                (ts.isVariableDeclaration(parent) &&
                  parent.parent.parent.parent === source),
            );
            if (owner) {
              const set = children.get(owner) ?? new Set();
              set.add(key);
              children.set(owner, set);
            }
          }
          const refs = usages.get(key) ?? new Map();
          if (!refs.has(path)) refs.set(path, node.getText(source));
          usages.set(key, refs);
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  function nested(decl, seen = new Set()) {
    for (const child of children.get(decl) ?? []) {
      if (seen.has(child)) continue;
      seen.add(child);
      nested(child, seen);
    }
    return [...seen].map((node) => node.name?.getText()).filter(Boolean);
  }
  function reference(decl, props) {
    const refs = usages.get(decl) ?? new Map();
    const snippet = [...refs.values()].find((code) => code.length <= 520);
    return {
      nested: nested(decl),
      locations: [...refs.keys()],
      snippet,
      inputs:
        props
          ?.getProperties()
          .filter((prop) =>
            prop.declarations?.some(
              (d) => !d.getSourceFile().isDeclarationFile,
            ),
          )
          .map((prop) => ({
            name: prop.name,
            optional: !!(prop.flags & ts.SymbolFlags.Optional),
            type: checker.typeToString(checker.getTypeOfSymbol(prop)),
            description: ts.displayPartsToString(
              prop.getDocumentationComment(checker),
            ),
          })) ?? [],
    };
  }
  const examples = {
    title: '주간 학습 현황',
    body: '이번 주에는 수학 기초 과정을 학습했습니다.',
    name: '김하늘',
    label: '학습 현황',
    author: '이선생',
    description: '최근 7일 동안의 학습 내용을 확인해 주세요.',
    message: '검토를 요청했습니다.',
    email: 'demo@example.invalid',
    space: 'demo',
    base: '/spaces/demo',
    href: '#',
    color: '#7a1f2e',
    className: '',
    date: '2026-12-21',
    id: 'demo',
    year: 2026,
    month: 11,
    page: 1,
    total: 10,
    count: 3,
    progress: 75,
    open: true,
    visible: true,
    preview: true,
    active: true,
    editable: true,
  };
  function sample(type, key, depth = 0) {
    if (!type || depth > 6) return null;
    const t = checker.getNonNullableType(type);
    const f = t.flags;
    if (t.aliasSymbol?.name === 'ReactNode' || key === 'children')
      return '학습 현황';
    if (t.getCallSignatures().length)
      return { $sample: /icon|Icon|Component/.test(key) ? 'icon' : 'callback' };
    if (f & ts.TypeFlags.Boolean) return examples[key] === true;
    if (t.isUnion()) return sample(t.types[0], key, depth + 1);
    if (t.isLiteral()) return t.value;
    if (
      f & ts.TypeFlags.StringLike &&
      ['from', 'to', 'start', 'end', 'created_at', 'updated_at'].includes(key)
    )
      return ['to', 'end'].includes(key)
        ? '2026-12-22T00:00:00.000Z'
        : '2026-12-15T00:00:00.000Z';
    if (f & ts.TypeFlags.StringLike)
      return typeof examples[key] === 'string'
        ? examples[key]
        : /At$|time|date/i.test(key)
          ? '2026-12-21T06:00:00.000Z'
          : '예시';
    if (f & ts.TypeFlags.NumberLike)
      return typeof examples[key] === 'number' ? examples[key] : 1;
    if (checker.isTupleType(t))
      return checker
        .getTypeArguments(t)
        .map((v) => sample(v, 'item', depth + 1));
    if (checker.isArrayType(t)) return [];
    const name = t.getSymbol()?.name;
    if (name === 'Date' || name === 'Set' || name === 'Map')
      return { $sample: name };
    if (name === 'Element' || name === 'ReactElement')
      return { $sample: 'element' };
    if (!(f & ts.TypeFlags.Object) && !t.isIntersection()) return null;
    const required = t
      .getProperties()
      .filter((x) => !(x.flags & ts.SymbolFlags.Optional));
    if (required.length > 65) return {};
    return Object.fromEntries(
      required.map((x) => [
        x.name,
        sample(checker.getTypeOfSymbol(x), x.name, depth + 1),
      ]),
    );
  }
  for (const file of files) {
    const src = program.getSourceFile(resolve(dir, 'src', file));
    if (!src?.symbol) continue;
    for (const symbol of checker.getExportsOfModule(src.symbol)) {
      const decl = symbol.valueDeclaration;
      if (!decl || decl.getSourceFile() !== src) continue;
      const name = symbol.name === 'default' ? decl.name?.text : symbol.name;
      if (name?.endsWith('Context') || !name || !/^[A-Z]/.test(name)) continue;
      const sig = checker.getTypeOfSymbol(symbol).getCallSignatures()[0];
      if (!sig && name === 'DynamicEditor') {
        components.push({
          file: file.replace(/\.tsx$/, ''),
          area: 'editor',
          name,
          exp: name,
          props: {},
          keys: ['body', 'editable', 'toolbar'],
          ...reference(decl),
        });
        continue;
      }
      if (!sig) continue;
      const result = checker.typeToString(sig.getReturnType());
      if (
        name !== 'DynamicEditor' &&
        !/Element|ReactNode|ReactPortal/.test(result)
      )
        continue;
      const param = sig.parameters[0];
      const props = param ? checker.getTypeOfSymbol(param) : null;
      const area = lms
        ? 'lms'
        : file.startsWith('features/')
          ? file.split('/')[1]
          : 'common';
      components.push({
        file: file.replace(/\.tsx$/, ''),
        area,
        name,
        exp: symbol.name,
        props: props ? sample(props, 'props') : {},
        ...reference(decl, props),
        keys: props?.getProperties().map((x) => x.name) ?? [],
      });
    }
  }
  if (!lms) {
    const ui = {};
    for (const source of program.getSourceFiles()) {
      const path = relative(resolve(dir, 'src'), source.fileName);
      if (!/^components\/ui\/.+\.tsx$/.test(path) || !source.symbol) continue;
      const group = path.split('/').pop().split('.')[0];
      ui[group] = [];
      for (let symbol of checker.getExportsOfModule(source.symbol)) {
        if (symbol.flags & ts.SymbolFlags.Alias)
          symbol = checker.getAliasedSymbol(symbol);
        const decl = symbol.valueDeclaration;
        if (!decl || !/^[A-Z]/.test(symbol.name)) continue;
        const sig = checker.getTypeOfSymbol(symbol).getCallSignatures()[0];
        if (!sig) continue;
        ui[group].push({
          name: symbol.name,
          ...reference(
            decl,
            sig.parameters[0] && checker.getTypeOfSymbol(sig.parameters[0]),
          ),
        });
      }
    }
    mkdirSync('stories/generated', { recursive: true });
    writeFileSync('stories/generated/ui.json', JSON.stringify(ui));
  }
}
scan(resolve('../papers_web'), false);
scan(resolve('../lms_web'), true);
const output = 'stories/generated';
mkdirSync(output, { recursive: true });
for (const file of readdirSync(output))
  if (file.endsWith('.stories.jsx')) unlinkSync(resolve(output, file));
const groups = {
  lms: '미니 LMS',
  common: '공통',
  home: '홈과 캘린더',
  account: '계정과 직원',
  auth: '로그인과 가입',
  board: '칸반',
  learning: '학습 로그',
  documents: '문서와 검토',
  editor: '편집기',
  department: '부서 문서',
  'course-logs': '강좌 분석',
  'ai-lab': 'AI LAB',
  assistant: '오목이',
  workspace: '업무 공간',
  marketing: '소개',
  search: '검색과 알림',
  reports: '보고서',
  members: '구성원',
  company: '조직 관리',
  catalog: '자료실',
  spaces: '공간',
  help: '도움말',
  'work-notes': '업무 노트',
};
for (const area of new Set(components.map((c) => c.area))) {
  const items = components.filter((c) => c.area === area);
  let code =
    "import {story} from '../Business';\nexport default {title:" +
    JSON.stringify('업무별 컴포넌트/' + (groups[area] ?? area)) +
    '};\n';
  if (area === 'lms')
    code =
      code.replace(
        'export default {title:',
        'export default {decorators:[Story=><LmsProvider><style>{css}</style><Story/></LmsProvider>],title:',
      ) +
      "import {LearnerProvider as LmsProvider} from '../../../lms_web/src/components/LearnerProvider';\nimport css from '../../../lms_web/src/app/globals.css?inline';\n\n";
  const names = new Set();
  for (const item of items) {
    const id = names.has(item.name) ? item.name + '_' + names.size : item.name;
    names.add(id);
    code +=
      'export const ' +
      id +
      '=story(()=>import("' +
      (area === 'lms' ? '../../../lms_web/src/' : '@/') +
      item.file +
      '"),' +
      JSON.stringify({ ...item, group: groups[area] ?? area }) +
      ');\n';
  }
  writeFileSync(resolve(output, area + '.stories.jsx'), code);
}
writeFileSync(
  resolve(output, 'index.json'),
  JSON.stringify(
    components.map(({ file, name, area, nested }) => ({
      nested,
      file,
      name,
      area,
      group: groups[area] ?? area,
    })),
  ),
);
console.log(
  components.length,
  'components in',
  new Set(components.map((c) => c.file)).size,
  'modules',
);
