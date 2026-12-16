import type { DocumentBlock } from '@papers/schemas';
/** Each insertion owns new editor IDs, including nested blocks. */
export function libraryBlocks(blocks: DocumentBlock[]): DocumentBlock[] {
  return blocks.map((source) => {
    const block = { ...source };
    delete block.id;
    if (Array.isArray(block.children))
      block.children = libraryBlocks(block.children as DocumentBlock[]);
    return block;
  });
}
