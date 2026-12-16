import { expect, it } from 'vitest';
import { libraryBlocks } from './libraryBlocks';
it('copies nested blocks without saved editor identities or changing the source', () => {
  const source = [
    {
      id: 'panel',
      type: 'pbPanel',
      children: [{ id: 'child', type: 'paragraph', content: '본문' }],
    },
  ];
  expect(libraryBlocks(source)).toEqual([
    { type: 'pbPanel', children: [{ type: 'paragraph', content: '본문' }] },
  ]);
  expect(source[0].children[0].id).toBe('child');
});
