'use client';

import { useSyncExternalStore } from 'react';
import { subscribe } from '@/features/workspace/model/useStored';
import { seedDocuments, storedDocuments } from '../utils/documentCatalog';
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
