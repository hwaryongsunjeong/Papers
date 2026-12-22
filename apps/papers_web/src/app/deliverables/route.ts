import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextRequest } from 'next/server';
import { projectSite, headers } from '../projectSites';
export const dynamic = 'force-dynamic';
export async function GET(request: NextRequest) {
  const redirect = projectSite(request, 'deliverables');
  if (redirect) return redirect;
  try {
    const html = await readFile(
      join(process.cwd(), '../deliverables/dist', 'index.html'),
      'utf8',
    );
    return new Response(html, {
      headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch {
    return new Response(
      '산출물 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      { status: 503, headers },
    );
  }
}
