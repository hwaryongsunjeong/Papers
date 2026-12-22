import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { NextRequest } from 'next/server';
import { employeeAccess, headers } from '../../employeeAccess';

export const dynamic = 'force-dynamic';
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.gif': 'image/gif',
};
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
) {
  const { path = [] } = await context.params;
  // Next canonicalizes /storybook/ to /storybook. Keep relative bundle URLs under the directory.
  if (!path.length)
    return new Response(null, {
      status: 307,
      headers: {
        ...headers,
        location:
          '/storybook/index.html' +
          (request.nextUrl.search || '?path=/story/papers--gallery'),
      },
    });
  const file = path.join('/');
  const extension = extname(file);
  const type = types[extension];
  if (
    !type ||
    path.some(
      (part) =>
        !part ||
        part.startsWith('.') ||
        part.includes('\0') ||
        /[\\/]/.test(part),
    )
  )
    return new Response(null, { status: 404 });
  // The manager, preview and catalog require a fresh session. Bundles contain only demo data.
  if (extension === '.html' || extension === '.json') {
    const denied = await employeeAccess(request);
    if (denied) return denied;
  }
  try {
    const bytes = await readFile(
      join(process.cwd(), '../storybook/storybook-static', file),
    );
    return new Response(new Uint8Array(bytes), {
      headers: {
        ...headers,
        'Content-Type': type,
        'Content-Security-Policy':
          file === 'iframe.html'
            ? "frame-ancestors 'self'; form-action 'none'"
            : "frame-ancestors 'none'",
      },
    });
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
