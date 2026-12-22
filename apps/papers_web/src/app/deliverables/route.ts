import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { authSessionSchema } from '@papers/schemas';
import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie',
  'X-Robots-Tag': 'noindex, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "frame-ancestors 'none'",
};
const go = (location: string) =>
  new Response(null, { status: 303, headers: { ...headers, location } });
export async function GET(request: NextRequest) {
  const session = request.cookies.get('pb_session')?.value;
  if (!session) return go('/login');
  const base =
    process.env.IDENTITY_URL ??
    (process.env.NODE_ENV === 'production'
      ? 'http://identity.papers.svc.cluster.local:4010'
      : 'http://127.0.0.1:4010');
  try {
    const identity = await fetch(new URL('/v2/auth/me', base), {
      headers: { Cookie: 'pb_session=' + encodeURIComponent(session) },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (identity.status === 401 || identity.status === 403) return go('/login');
    if (!identity.ok) throw new Error('Identity unavailable');
    const { user } = authSessionSchema.parse(await identity.json());
    if (!user.is_active) return go('/login');
    if (user.must_change_password) return go('/change-password');
    const html = await readFile(
      join(process.cwd(), 'private', 'deliverables.html'),
      'utf8',
    );
    return new Response(html, {
      headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch {
    return new Response(
      '인증 또는 산출물 조회에 실패했습니다. 잠시 후 다시 시도해 주세요.',
      { status: 503, headers },
    );
  }
}
