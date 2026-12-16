import { NextRequest, NextResponse } from 'next/server';

// Only public read-only catalog routes are exposed; no cookies or arbitrary URLs forwarded.
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const reviewRead =
    (path.length === 3 &&
      path[0] === 'tracks' &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) &&
      path[2] === 'reviews') ||
    (path.length === 4 &&
      path[0] === 'learners' &&
      path[2] === 'reviews' &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[3]));
  if (
    !reviewRead &&
    !(
      path.length === 1 &&
      ['categories', 'tracks', 'learners'].includes(path[0])
    ) &&
    !(
      path.length === 2 &&
      ['tracks', 'learners', 'contents'].includes(path[0]) &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1])
    ) &&
    !(
      path.length === 5 &&
      path[0] === 'learners' &&
      path[2] === 'contents' &&
      path[4] === 'progress' &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) &&
      /^[a-zA-Z0-9_-]{1,20}$/.test(path[3])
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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (
    path.length !== 3 ||
    path[0] !== 'learners' ||
    !/^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) ||
    !['events', 'quiz-submissions', 'consent'].includes(path[2])
  )
    return NextResponse.json(
      { message: '요청 경로를 확인해 주세요.' },
      { status: 404 },
    );
  return forwardWrite(request, path, 'POST');
}
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (
    path.length !== 4 ||
    path[0] !== 'learners' ||
    path[2] !== 'reviews' ||
    !/^[a-zA-Z0-9_-]{1,20}$/.test(path[1]) ||
    !/^[a-zA-Z0-9_-]{1,20}$/.test(path[3])
  )
    return NextResponse.json(
      { message: '요청 경로를 확인해 주세요.' },
      { status: 404 },
    );
  return forwardWrite(request, path, 'PUT');
}
async function forwardWrite(
  request: NextRequest,
  path: string[],
  method: 'POST' | 'PUT',
) {
  if (
    request.headers.get('origin') !==
    `${request.nextUrl.protocol}//${request.headers.get('host')}`
  )
    return NextResponse.json(
      { message: '허용되지 않은 요청입니다.' },
      { status: 403 },
    );
  try {
    const body = await request.text();
    if (body.length > 32000)
      return NextResponse.json(
        { message: '요청이 너무 큽니다.' },
        { status: 413 },
      );
    const response = await fetch(
      new URL(
        '/v1/' + path.join('/'),
        process.env.LMS_API_URL ?? 'http://127.0.0.1:4030',
      ),
      {
        method,
        headers: {
          'Content-Type': 'application/json',
          Origin: process.env.LMS_WEB_ORIGIN ?? 'http://localhost:3001',
        },
        body,
        signal: AbortSignal.timeout(15000),
        redirect: 'error',
      },
    );
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { message: '변경 사항을 저장하지 못했습니다. 다시 시도해 주세요.' },
      { status: 503 },
    );
  }
}
