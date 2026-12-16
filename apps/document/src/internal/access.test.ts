import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { authorizeInternal, internalKey } from './access.js';
import { indexText } from './documents.js';
const request = (authorization: string) =>
  ({ get: () => authorization }) as unknown as Request;
afterEach(() => vi.unstubAllEnvs());
describe('internal Document boundary', () => {
  it('fails closed with absent credentials and rejects another service scope', () => {
    vi.stubEnv('DOCUMENT_INDEXER_TOKEN', '');
    expect(() => internalKey('indexer')).toThrow();
    vi.stubEnv('DOCUMENT_INDEXER_TOKEN', 'i'.repeat(32));
    vi.stubEnv('DOCUMENT_RAG_TOKEN', 'r'.repeat(32));
    expect(() =>
      authorizeInternal(request('Bearer ' + 'i'.repeat(32)), 'indexer'),
    ).not.toThrow();
    expect(() =>
      authorizeInternal(request('Bearer ' + 'r'.repeat(32)), 'indexer'),
    ).toThrow();
    expect(() => authorizeInternal(request(''), 'rag')).toThrow();
  });
  it('uses the same canonical text for indexing and permission hashes and erases tombstone text', () => {
    const row = {
      title: '제목',
      body_text: '본문',
      report_data: null,
      deleted_at: null,
    };
    expect(indexText(row)).toBe('본문');
    expect(indexText({ ...row, body_text: '' })).toBe('제목');
    expect(
      indexText({
        ...row,
        body_text: null,
        report_data: '{"summary":"보고서"}',
      }),
    ).toBe('{"summary":"보고서"}');
    expect(indexText({ ...row, deleted_at: '2026-12-16' })).toBe('');
  });
});
