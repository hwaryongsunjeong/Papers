import { authSessionSchema } from '@papers/schemas';
import type { NextRequest } from 'next/server';

export const headers = {
  'Cache-Control': 'private, no-store, max-age=0',
  Vary: 'Cookie',
  'X-Robots-Tag': 'noindex, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "frame-ancestors 'none'",
};
const go = (location: string) =>
  new Response(null, { status: 303, headers: { ...headers, location } });
export async function employeeAccess(request: NextRequest, scope?: 'learning') {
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
    if (
      scope === 'learning' &&
      (user.role === 'ADMIN' || user.department_key !== 'service')
    )
      return new Response('학습 로그 조회 권한이 없습니다.', {
        status: 403,
        headers,
      });
    return null;
  } catch {
    return new Response('직원 인증을 확인할 수 없습니다.', {
      status: 503,
      headers,
    });
  }
}
