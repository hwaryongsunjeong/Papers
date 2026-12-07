/** Follow every cursor; a repeated cursor is an invalid response, not an endless request loop. */
export async function readAllPages<T>(
  path: string,
  read: (path: string) => Promise<{ items: T[]; nextCursor?: string | null }>,
) {
  const items: T[] = [],
    seen = new Set<string>();
  let cursor: string | null | undefined;
  do {
    const page = await read(
      path +
        (cursor
          ? (path.includes('?') ? '&' : '?') +
            'cursor=' +
            encodeURIComponent(cursor)
          : ''),
    );
    items.push(...page.items);
    cursor = page.nextCursor;
    if (cursor && seen.has(cursor))
      throw new Error('목록의 다음 페이지를 확인하지 못했어요.');
    if (cursor) seen.add(cursor);
  } while (cursor);
  return { items };
}
