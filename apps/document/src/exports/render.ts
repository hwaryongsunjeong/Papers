import { parentHtml } from '../reports/parent-layout.js';
import { courseCsvRows } from '../course-reports/csv.js';
import { mkdtemp, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { z } from 'zod';
import {
  documentBodySchema,
  documentKindSchema,
  learningReportDataSchema,
  courseReportDataSchema,
  type DocumentBlock,
  type DocumentExportFormat,
} from '@papers/schemas';
import { renderReport } from '../reports/render.js';

export const MAX_EXPORT_BYTES = 100 * 1024 * 1024;
export class ExportFailure extends Error {
  constructor(
    readonly code:
      | 'RENDER_FAILED'
      | 'SOURCE_UNAVAILABLE'
      | 'FILE_TOO_LARGE'
      | 'STORAGE_FAILED',
    readonly permanent = false,
  ) {
    super(code);
  }
}
const snapshotSchema = z.strictObject({
  version: z.literal(1),
  document_id: z.uuid(),
  source_version: z.number().int().positive(),
  kind: documentKindSchema,
  title: z.string().max(200),
  body: z.object({
    version: z.literal(1),
    sections: z
      .array(z.object({ heading: z.string(), blocks: documentBodySchema }))
      .max(2000),
  }),
  report_data: z.unknown(),
});
export type ExportSnapshot = z.infer<typeof snapshotSchema>;
export function parseSnapshot(value: unknown): ExportSnapshot {
  if (typeof value === 'string') value = JSON.parse(value);
  if (Buffer.byteLength(JSON.stringify(value)) > 8 * 1024 * 1024)
    throw new ExportFailure('FILE_TOO_LARGE', true);
  return snapshotSchema.parse(value);
}
const escape = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
const record = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
// Only visible inline text is allowed. URLs, HTML, styles and arbitrary props never execute.
function text(v: unknown): string {
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return v.map(text).join('');
  const obj = record(v);
  if (typeof obj.text === 'string') return obj.text;
  return obj.content ? text(obj.content) : '';
}
function blocksHtml(blocks: DocumentBlock[]): string {
  const parts: string[] = [];
  let list = '';
  for (const b of blocks) {
    const tag =
      b.type === 'numberedListItem'
        ? 'ol'
        : b.type === 'bulletListItem'
          ? 'ul'
          : '';
    if (list !== tag) {
      if (list) parts.push(`</${list}>`);
      if (tag) parts.push(`<${tag}>`);
      list = tag;
    }
    parts.push(blockHtml(b));
  }
  if (list) parts.push(`</${list}>`);
  return parts.join('');
}
function blockHtml(b: DocumentBlock): string {
  const props = record(b.props),
    content = escape(text(b.content));
  const children = Array.isArray(b.children)
    ? blocksHtml(b.children as DocumentBlock[])
    : '';
  let result: string;
  switch (b.type) {
    case 'heading': {
      const level = [1, 2, 3].includes(Number(props.level))
        ? Number(props.level)
        : 2;
      result = `<h${level}>${content}</h${level}>`;
      break;
    }
    case 'table': {
      const rows = record(b.content).rows;
      result =
        '<table>' +
        (Array.isArray(rows)
          ? rows
              .map(
                (r) =>
                  '<tr>' +
                  (Array.isArray(record(r).cells)
                    ? (record(r).cells as unknown[])
                        .map((c) => `<td>${escape(text(c))}</td>`)
                        .join('')
                    : '') +
                  '</tr>',
              )
              .join('')
          : '') +
        '</table>';
      break;
    }
    case 'bulletListItem':
    case 'numberedListItem':
      return `<li>${content}${children}</li>`;
    case 'checkListItem':
      result = `<p>${props.checked ? '☑' : '☐'} ${content}</p>`;
      break;
    case 'quote':
      result = `<blockquote>${content}</blockquote>`;
      break;
    case 'codeBlock':
      result = `<pre>${content}</pre>`;
      break;
    case 'educationMetric': {
      const value = Math.min(100, Math.max(0, Number(props.value) || 0));
      result = `<p>${escape(text(props.label))}: ${value}${props.mode === 'score' ? '점' : '%'}</p>`;
      break;
    }
    case 'pbStatus':
      result = `<p>[${escape(text(props.value))}]</p>`;
      break;
    case 'divider':
      result = '<hr>';
      break;
    case 'image':
    case 'video':
    case 'audio':
    case 'file':
      result = `<p class="attachment">[첨부 ${escape(b.type)}] ${escape(text(props.caption) || text(props.name))}</p>`;
      break;
    default:
      result = `<p>${content}</p>`;
  }
  return result + (children ? `<div class="children">${children}</div>` : '');
}
export function exportHtml(snapshot: ExportSnapshot) {
  let sections = snapshot.body.sections;
  if (['lms_summary', 'lms_parent'].includes(snapshot.kind)) {
    const report = learningReportDataSchema.parse(snapshot.report_data);
    if (report.kind !== snapshot.kind)
      throw new ExportFailure('RENDER_FAILED', true);
    if (report.kind === 'lms_parent') return parentHtml(report.data, escape);
    sections = [{ heading: '', blocks: renderReport(report).body }];
  }
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><style>
@page { size:A4; margin:18mm; } body{font:11pt "Noto Sans CJK KR","Apple SD Gothic Neo",sans-serif;color:#202124;line-height:1.65;overflow-wrap:anywhere} h1{font-size:22pt}h2{font-size:16pt}h3{font-size:13pt} h1,h2,h3{break-after:avoid}table{border-collapse:collapse;width:100%;font-size:9pt;table-layout:fixed}td{border:1px solid #ccc;padding:6px;vertical-align:top}tr{break-inside:avoid}pre{white-space:pre-wrap;background:#f5f5f5;padding:10px}p{white-space:pre-wrap}.children{margin-left:14px}blockquote{border-left:3px solid #aaa;padding-left:12px}.attachment{color:#666}
</style></head><body><h1>${escape(snapshot.title)}</h1>${sections.map(({ heading, blocks }) => (heading.trim() ? `<h2>${escape(heading)}</h2>` : '') + blocksHtml(blocks)).join('')}</body></html>`;
}
// UTF-8 BOM + CRLF; protect spreadsheet consumers against formula injection.
export function csvCell(value: unknown) {
  let v = value === null || value === undefined ? '' : String(value);
  if (/^[\s\uFEFF]*[=+@-]/u.test(v) || /^[\t\r\n]/.test(v)) v = "'" + v;
  return '"' + v.replaceAll('"', '""') + '"';
}
export function exportCsv(snapshot: ExportSnapshot) {
  if (snapshot.kind === 'lms_course') {
    const result = courseReportDataSchema.safeParse(snapshot.report_data);
    if (!result.success) throw new ExportFailure('RENDER_FAILED', true);
    return encodeCsv(courseCsvRows(result.data, snapshot.title));
  }
  const report = learningReportDataSchema.parse(snapshot.report_data);
  if (report.kind !== snapshot.kind)
    throw new ExportFailure('RENDER_FAILED', true);
  const rows: unknown[][] = [
    ['보고서', snapshot.title],
    ['기간 시작 (UTC)', report.data.period.from],
    ['기간 끝 (UTC, 미포함)', report.data.period.to],
    ['집계 갱신 (UTC)', report.data.refreshed_at],
  ];
  if (report.kind === 'lms_summary') {
    rows.push(
      ['학습자별 현황'],
      ['이름', '이벤트 수', '영상 시청 수', '퀴즈 응시 수', '평균 점수'],
    );
    for (const l of report.data.learners)
      rows.push([
        l.name,
        l.events,
        l.video_views,
        l.quiz_attempts,
        l.average_score,
      ]);
    rows.push(
      [],
      ['강좌별 현황'],
      ['강좌', '수강자 수', '완강자 수', '평균 진도 (%)'],
    );
    for (const t of report.data.tracks)
      rows.push([t.title, t.learners, t.completed, t.average_progress]);
  } else {
    const { learner: l, quizzes, narrative } = report.data;
    rows.push(
      ['학습자', l.name],
      ['이벤트 수', '영상 시청 수', '퀴즈 응시 수', '평균 점수'],
      [l.events, l.video_views, l.quiz_attempts, l.average_score],
      ['요약', narrative],
      [],
      ['수강 강좌', '진도 (%)', '완강 여부'],
    );
    for (const t of l.progress)
      rows.push([t.title, t.progress, t.completed ? '완강' : '학습 중']);
    rows.push([], ['강좌', '퀴즈', '응시일 (UTC)', '점수']);
    for (const q of quizzes)
      rows.push([q.track_title, q.title, q.submitted_at, q.score]);
  }
  return encodeCsv(rows);
}
function encodeCsv(rows: unknown[][]) {
  return Buffer.from(
    '\uFEFF' +
      rows.map((row) => row.map(csvCell).join(',')).join('\r\n') +
      '\r\n',
  );
}
export async function renderExport(
  snapshot: ExportSnapshot,
  format: DocumentExportFormat,
): Promise<Buffer> {
  if (format === 'csv') return exportCsv(snapshot);
  const directory = await mkdtemp(join(tmpdir(), 'papers-export-'));
  try {
    const source = join(directory, 'document.html'),
      output = join(directory, 'document.pdf');
    await writeFile(source, exportHtml(snapshot), { mode: 0o600 });
    const executable =
      process.env.DOCUMENT_EXPORT_CHROMIUM_PATH ?? '/usr/bin/chromium';
    await new Promise<void>((resolve, reject) => {
      // No --no-sandbox. Runtime must support Chromium's sandbox; never load user URLs.
      const child = spawn(
        executable,
        [
          '--headless',
          '--disable-gpu',
          '--disable-background-networking',
          '--disable-component-update',
          '--disable-sync',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-extensions',
          '--no-pdf-header-footer',
          `--user-data-dir=${join(directory, 'profile')}`,
          `--print-to-pdf=${output}`,
          pathToFileURL(source).href,
        ],
        { stdio: 'ignore', detached: true },
      );
      const kill = () => {
        if (child.pid) {
          try {
            process.kill(-child.pid, 'SIGKILL');
          } catch {
            /* already exited */
          }
        }
      };
      const timer = setTimeout(() => {
        kill();
        reject(new ExportFailure('RENDER_FAILED'));
      }, 30000);
      child.once('error', () => {
        clearTimeout(timer);
        reject(new ExportFailure('RENDER_FAILED'));
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        kill();
        if (code === 0) resolve();
        else reject(new ExportFailure('RENDER_FAILED'));
      });
    });
    const size = (await stat(output)).size;
    if (size > MAX_EXPORT_BYTES)
      throw new ExportFailure('FILE_TOO_LARGE', true);
    const bytes = await readFile(output);
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-')))
      throw new ExportFailure('RENDER_FAILED');
    return bytes;
  } finally {
    await rm(directory, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100,
    });
  }
}
