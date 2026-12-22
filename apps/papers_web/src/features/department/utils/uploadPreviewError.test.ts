import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createV2Client, V2ApiError } from '@/lib/api/v2-client';
import { uploadPreviewError } from './uploadPreviewError';

afterEach(() => {
  vi.unstubAllGlobals();
});
it('게이트웨이 XML 403을 사용자 권한 오류로 안내하지 않는다', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response('<Error>AccessDenied</Error>', {
        status: 403,
        headers: { 'content-type': 'application/xml' },
      }),
    ),
  );
  const request = createV2Client(() => '/api/document');
  const result = await request('documents/import/preview', z.object({}), {
    method: 'POST',
  }).catch(uploadPreviewError);
  expect(result).toContain('AI 분석 결과를 받지 못했어요');
});
it('서버의 권한·근거·혼잡 안내를 유지하고 시간 초과와 통신 오류를 구분한다', () => {
  for (const [status, code] of [
    [403, 'FORBIDDEN'],
    [422, 'REPORT_NO_EVIDENCE'],
    [429, 'REPORT_BUSY'],
  ] as const)
    expect(uploadPreviewError(new V2ApiError(status, code, '서버 안내'))).toBe(
      '서버 안내',
    );
  expect(
    uploadPreviewError(new V2ApiError(0, 'REQUEST_TIMEOUT', '')),
  ).toContain('시간이 초과');
  expect(uploadPreviewError(new V2ApiError(0, 'NETWORK_ERROR', ''))).toContain(
    '네트워크',
  );
});
