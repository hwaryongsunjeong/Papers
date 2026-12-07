import { documents, sampleIds } from '@/features/home/model/sample';
import { useSyncExternalStore } from 'react';
import { subscribe } from '@/features/workspace/model/useStored';
import { boardReference } from '@/features/board/model/boardReference';
export type BoardDocument = {
  id: string;
  title: string;
  status: string;
  priority?: string;
  reason?: string;
  reviewer?: string;
  body?: string;
};

export function decodeDocumentId(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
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
function storedDocuments(space: string) {
  const prefix = 'pb-ui-' + space + '/docs/';
  try {
    return JSON.stringify(
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith(prefix))
        .sort(
          (a, b) =>
            Number(a === decodeDocumentId(a)) -
            Number(b === decodeDocumentId(b)),
        )
        .flatMap((key) => {
          try {
            const item = JSON.parse(sessionStorage.getItem(key) || 'null');
            return typeof item?.title === 'string' &&
              typeof item?.status === 'string'
              ? [
                  {
                    id: decodeDocumentId(key.slice(prefix.length)),
                    title: item.title,
                    status: item.status,
                    priority: item.priority,
                    reason: item.reason,
                    reviewer: item.reviewer,
                    body: item.body,
                  },
                ]
              : [];
          } catch {
            return [];
          }
        }),
    );
  } catch {
    return '[]';
  }
}
export function useBoardDocuments(space: string) {
  const rows = new Map(seedDocuments(space).map((doc) => [doc.id, doc]));
  const raw = useSyncExternalStore(
    subscribe,
    () => storedDocuments(space),
    () => '[]',
  );
  for (const doc of JSON.parse(raw) as ReturnType<typeof seedDocuments>)
    rows.set(doc.id, doc);
  return Array.from(rows.values());
}

export function readBoardDocuments(space: string): BoardDocument[] {
  const rows = new Map(seedDocuments(space).map((doc) => [doc.id, doc]));
  for (const doc of JSON.parse(storedDocuments(space)) as BoardDocument[])
    rows.set(doc.id, doc);
  return Array.from(rows.values());
}
