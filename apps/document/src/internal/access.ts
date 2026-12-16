import type { Request } from 'express';
import { equal, fail } from '@papers/server';
export function internalKey(scope: 'indexer' | 'rag') {
  const key =
    process.env[
      scope === 'indexer' ? 'DOCUMENT_INDEXER_TOKEN' : 'DOCUMENT_RAG_TOKEN'
    ];
  if (!key || key.length < 32)
    fail(503, 'INTERNAL_AUTH_UNAVAILABLE', '내부 인증이 설정되지 않았습니다.');
  return key;
}
export function authorizeInternal(req: Request, scope: 'indexer' | 'rag') {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!equal(token, internalKey(scope)))
    fail(401, 'INTERNAL_UNAUTHORIZED', '내부 호출 인증이 필요합니다.');
}
