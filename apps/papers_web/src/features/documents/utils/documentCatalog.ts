import { seedDocuments } from '../__fixtures__/seedDocuments';
export { seedDocuments } from '../__fixtures__/seedDocuments';
import { readRaw, storedKeys } from '@/store/preview-store';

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
export function storedDocuments(space: string) {
  const prefix = 'pb-ui-' + space + '/docs/';
  try {
    return JSON.stringify(
      storedKeys(prefix)
        .sort(
          (a, b) =>
            Number(a === decodeDocumentId(a)) -
            Number(b === decodeDocumentId(b)),
        )
        .flatMap((key) => {
          try {
            const item = JSON.parse(readRaw(key) || 'null');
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

export function readBoardDocuments(space: string): BoardDocument[] {
  const rows = new Map(seedDocuments(space).map((doc) => [doc.id, doc]));
  for (const doc of JSON.parse(storedDocuments(space)) as BoardDocument[])
    rows.set(doc.id, doc);
  return Array.from(rows.values());
}
