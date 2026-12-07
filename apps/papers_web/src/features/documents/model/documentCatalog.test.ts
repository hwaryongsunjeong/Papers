import { expect, it } from 'vitest';
import {
  decodeDocumentId,
  seedDocuments,
} from '@/features/documents/model/documentCatalog';

it('보드 링크의 인코딩된 한글 ID로 같은 검토 문서를 연다', () => {
  const docs = seedDocuments('demo');
  const doc = docs.find((item) => item.status === '검토대기')!;
  expect(
    docs.find(
      (item) => item.id === decodeDocumentId(encodeURIComponent(doc.id)),
    ),
  ).toEqual(doc);
  expect(decodeDocumentId('진행률 90%')).toBe('진행률 90%');
});
