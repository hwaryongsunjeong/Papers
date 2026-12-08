import { documents, sampleIds } from '@/features/home/__fixtures__/sample';
import { boardReference } from '@/features/board/__fixtures__/boardReference';
import type { BoardDocument } from '../utils/documentCatalog';
export function seedDocuments(space: string): BoardDocument[] {
  const seeds: BoardDocument[] = documents
    .filter((row) => sampleIds[row[2]] === space)
    .map((row) => ({
      id: row[0] as string,
      title: row[0] as string,
      status: row[5] === '작성 중' ? '작성한 문서' : (row[5] as string),
    }));
  if (space === 'demo')
    for (const [id, status] of [
      ['11/30 일간 보고', '작성한 문서'],
      ['10월 성과 보고', '검토대기'],
      ['테트리스RPG 유저 반응 · 11월 4주', '확정'],
      ['11월 3주차 주간 보고', '확정'],
    ])
      if (!seeds.some((doc) => doc.id === id))
        seeds.push({ id, title: id, status });
  return seeds.map((doc) => ({
    ...doc,
    priority: boardReference[doc.id]?.priority,
  }));
}
