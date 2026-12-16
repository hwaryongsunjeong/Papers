import { NextRequest, NextResponse } from 'next/server';

// Only public read-only catalog routes are exposed; no cookies or arbitrary URLs forwarded.
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (
    !(
      path.length === 1 &&
      ['categories', 'tracks', 'learners'].includes(path[0])
    ) &&
    !(
      path.length === 2 &&
      ['tracks', 'learners'].includes(path[0]) &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1])
    ) &&
    !(
      path.length === 3 &&
      path[0] === 'learners' &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) &&
      path[2] === 'enrollments'
    )
  ) {
    return NextResponse.json(
      {
        code: 'NOT_FOUND',
        message: '강좌를 찾을 수 없습니다.',
        trace_id: crypto.randomUUID(),
      },
      { status: 404 },
    );
  }
  try {
    const base = process.env.LMS_API_URL ?? 'http://127.0.0.1:4030';
    const upstream = new URL(`/v1/${path.join('/')}`, base);
    upstream.search = request.nextUrl.search;
    const response = await fetch(upstream, {
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
      redirect: 'error',
    });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      {
        code: 'SERVICE_UNAVAILABLE',
        message: '서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
        trace_id: crypto.randomUUID(),
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
