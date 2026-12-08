import { previewFolders } from '../__fixtures__/previewFolders';
export { previewFolders } from '../__fixtures__/previewFolders';
import { useProduct, statusLabel } from '@/features/workspace/model/ProductProvider';
import { useSyncExternalStore } from 'react';
import { readSpaces, colors } from '@/features/spaces/utils/spacePreview';
import { readBoardDocuments, type BoardDocument } from '@/features/documents/utils/documentCatalog';
import { subscribe } from '@/features/workspace/model/useStored';
export type HomeSpace = {
  id: string;
  name: string;
  color: string;
  avatar?: string;
  docs: BoardDocument[];
};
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
