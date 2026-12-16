// Server-only runtime settings. Never infer the trusted Origin from proxy headers.
export function lmsServerConfig() {
  const production = process.env.NODE_ENV === 'production';
  const api = process.env.LMS_API_URL;
  const origin = process.env.LMS_WEB_ORIGIN;
  if (production && (!api || !origin)) {
    throw new Error('LMS_API_URL and LMS_WEB_ORIGIN are required');
  }
  const apiUrl = new URL(api ?? 'http://127.0.0.1:4030');
  const webUrl = new URL(origin ?? 'http://localhost:3001');
  for (const url of [apiUrl, webUrl]) {
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    )
      throw new Error('Expected a plain HTTP(S) origin');
  }
  // next start is also used for isolated loopback integration tests.
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(
    webUrl.hostname,
  );
  if (production && !loopback && webUrl.protocol !== 'https:') {
    throw new Error('Production LMS_WEB_ORIGIN must use HTTPS');
  }
  return { apiUrl: apiUrl.origin, webOrigin: webUrl.origin };
}
