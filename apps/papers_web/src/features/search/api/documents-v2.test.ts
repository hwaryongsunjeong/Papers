import { expect, it, vi } from 'vitest';
vi.mock('@/features/documents/api/documents-v2', () => ({
  documentRequest: vi.fn(),
}));
import { documentRequest } from '@/features/documents/api/documents-v2';
import { documentSearchParams, searchDocumentsV2 } from './documents-v2';
it('encodes literal queries and repeated status filters with a bounded page size', () => {
  const params = documentSearchParams({
    q: '  100% & 한글  ',
    status: ['draft', 'review'],
    sort: 'title:asc',
    limit: 20,
  });
  expect(params.get('q')).toBe('100% & 한글');
  expect(params.get('status')).toBe('draft,review');
  expect(params.get('limit')).toBe('20');
});
it('forwards cancellation and cursor without reading all result pages', () => {
  const signal = new AbortController().signal;
  searchDocumentsV2(
    { q: '본문', sort: 'updated_at:desc', limit: 20 },
    'next',
    signal,
  );
  expect(documentRequest).toHaveBeenCalledWith(
    expect.stringContaining('cursor=next'),
    expect.anything(),
    { signal },
  );
});
