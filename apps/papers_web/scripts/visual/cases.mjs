import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url),
  ts = require('typescript');
const app = fileURLToPath(new URL('../../src/app', import.meta.url));
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(dir + '/' + e.name) : [dir + '/' + e.name],
  );
const replacements = {
  spaceId: 'demo',
  id: 'demo',
  companyId: 'demo',
  key: 'service',
  week: 'week4',
  token: 'demo',
  state: 'invalid',
  slug: 'weekly-report',
};
const routes = files(app)
  .filter((p) => p.endsWith('/page.tsx'))
  .map(
    (p) =>
      p
        .slice(app.length)
        .replace(/\/\([^/]+\)/g, '')
        .replace(/\/page.tsx$/, '')
        .replace(/\[(\w+)\]/g, (_, n) => replacements[n]) || '/',
  );
const exp = {};
vm.runInNewContext(
  ts.transpileModule(
    readFileSync(app + '/(internal)/pages/catalog.ts', 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
  ).outputText,
  { exports: exp },
);
const extras = [
  '/documents/v8-service-1',
  '/documents/v8-service-2',
  '/documents/v8-service-3',
  '/documents/v8-service-4',
  '/documents/v8-service-report',
  '/login/preview/loading',
  '/login/preview/server',
  '/departments/lab/board',
  '/departments/lab/documents/templates',
  '/departments/lab/documents/blocks',
  '/documents/v8-lab-report',
  '/work-notes/review-ready',
  '/work-notes/model-comparison',
  '/work-notes/reading-reports',
];
export const removedRoutes = ['/welcome', '/about', '/guide', '/pricing'];
export const intentionalRoutes = [
  ...removedRoutes,
  '/terms',
  '/privacy',
  '/contact',
  '/pages',
];
export const routeCases = [
  ...new Set([...routes, ...exp.pages.map((p) => p[2]), ...extras]),
]
  .sort()
  .map((url, i) => ({
    id: `route-${String(i).padStart(3, '0')}`,
    url,
    role: url === '/admin/users' || url === '/reports' ? 'ADMIN' : 'STAFF',
    department: url.includes('lab') ? 'lab' : 'service',
  }));
routeCases.push(
  { id: 'role-ceo-home', url: '/', role: 'ADMIN', department: null },
  { id: 'role-lead-home', url: '/', role: 'LEAD', department: 'service' },
  {
    id: 'role-lead-review',
    url: '/documents/v8-service-2',
    role: 'LEAD',
    department: 'service',
  },
);
