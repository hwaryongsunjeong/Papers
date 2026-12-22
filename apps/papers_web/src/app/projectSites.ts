import type { NextRequest } from 'next/server';

export const headers = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "frame-ancestors 'none'",
};

// Keep old bookmarks working. Never build a redirect origin from a request header.
export function projectSite(
  request: NextRequest,
  site: 'deliverables' | 'storybook',
  file = '',
) {
  const host = (request.headers.get('host') ?? request.nextUrl.host)
    .toLowerCase()
    .replace(/:\d+$/, '');
  const target = site + '.paperbird.cloud';
  if (host === target || host === 'localhost' || host === '127.0.0.1')
    return null;
  if (host !== 'paperbird.cloud')
    return new Response(null, { status: 404, headers });
  const url = new URL('https://' + target);
  if (site === 'storybook' && file !== 'index.html') url.pathname = '/' + file;
  url.search = request.nextUrl.search;
  return new Response(null, {
    status: 307,
    headers: { ...headers, location: url.href },
  });
}
