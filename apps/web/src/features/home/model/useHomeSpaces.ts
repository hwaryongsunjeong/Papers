import {
  useProduct,
  statusLabel,
} from '@/features/workspace/model/ProductProvider';
import { useSyncExternalStore } from 'react';
import { readSpaces, colors } from '@/features/spaces/model/spacePreview';
import {
  readBoardDocuments,
  type BoardDocument,
} from '@/features/documents/model/documentCatalog';
import { subscribe } from '@/features/workspace/model/useStored';
export type HomeSpace = {
  id: string;
  name: string;
  color: string;
  avatar?: string;
  docs: BoardDocument[];
};
export const previewFolders = [
  { id: 'demo', name: '테트리스RPG', color: '#cdbb97' },
  { id: 'block-puzzle', name: '블록퍼즐 모바일', color: '#a9bac8' },
  { id: 'prototype', name: '몬스터 디펜스', color: '#b7c6b2' },
  { id: 'card-battler', name: '카드 배틀러', color: '#d6b1a6' },
  { id: 'puzzle-island', name: '퍼즐 아일랜드', color: '#c3b9d0' },
];
export function useHomeSpaces(sample = false, empty = false): HomeSpace[] {
  const product = useProduct();
  const snapshot = () =>
    JSON.stringify(
      empty
        ? []
        : sample
          ? previewFolders.map((s) => ({
              ...s,
              docs: readBoardDocuments(s.id),
            }))
          : readSpaces().map((s) => ({
              ...s,
              id: s.id || 'local',
              color: colors[s.color],
              docs: readBoardDocuments(s.id || 'local'),
            })),
    );
  const raw = useSyncExternalStore(subscribe, snapshot, () => '[]');
  return product
    ? product.spaces.map((space) => ({
        ...space,
        docs: space.docs.map((doc) => ({
          ...doc,
          status: statusLabel[doc.status],
        })),
      }))
    : JSON.parse(raw);
}
