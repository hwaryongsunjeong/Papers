import { describe, expect, it } from 'vitest';
import {
  createLibraryItemSchema,
  updateLibraryItemSchema,
  libraryQuerySchema,
  libraryItemSchema,
} from './library';
const draft = {
  item_type: 'template',
  name: ' 회의록 ',
  scope: 'personal',
  category_label: '업무',
  content_blocks: [],
};
describe('library contract', () => {
  it('normalizes metadata and rejects forged ownership', () => {
    expect(createLibraryItemSchema.parse(draft).name).toBe('회의록');
    expect(
      createLibraryItemSchema.safeParse({ ...draft, author_user_id: 'other' })
        .success,
    ).toBe(false);
  });
  it('requires optimistic version and safe block bodies', () => {
    const { item_type: _, ...edit } = draft;
    expect(updateLibraryItemSchema.safeParse(edit).success).toBe(false);
    expect(
      createLibraryItemSchema.safeParse({
        ...draft,
        content_blocks: [{ type: 'script' }],
      }).success,
    ).toBe(false);
  });
  it('does not coerce false to true or numeric identifiers', () => {
    expect(libraryQuerySchema.parse({ favorite: 'false' }).favorite).toBe(
      'false',
    );
    expect(libraryItemSchema.safeParse({ ...draft, id: 123 }).success).toBe(
      false,
    );
  });
});
