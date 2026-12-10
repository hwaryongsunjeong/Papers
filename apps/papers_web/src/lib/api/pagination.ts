/** path에 쿼리 파라미터 하나를 붙인다. */
export function withParam(path: string, name: string, value: string) {
  return (
    path +
    (path.includes('?') ? '&' : '?') +
    name +
    '=' +
    encodeURIComponent(value)
  );
}

/**
 * 받아 둔 첫 페이지에서 시작해 커서를 끝까지 따라가며 항목을 모은다.
 * 한 응답에 커서가 두 개 있는 목록(예: 구성원과 초대)은 이 함수를 커서마다 부른다.
 * 같은 커서가 다시 오면 끝없이 요청하지 않고 잘못된 응답으로 본다.
 */
export async function followCursor<P, T>(
  first: P,
  {
    cursorOf,
    itemsOf,
    read,
  }: {
    cursorOf: (page: P) => string | null | undefined;
    itemsOf: (page: P) => T[] | undefined;
    read: (cursor: string) => Promise<P>;
  },
) {
  const items: T[] = [...(itemsOf(first) ?? [])],
    seen = new Set<string>();
  let cursor = cursorOf(first);
  while (cursor) {
    if (seen.has(cursor))
      throw new Error('목록의 다음 페이지를 확인하지 못했어요.');
    seen.add(cursor);
    const page = await read(cursor);
    items.push(...(itemsOf(page) ?? []));
    cursor = cursorOf(page);
  }
  return items;
}

/** Follow every cursor; a repeated cursor is an invalid response, not an endless request loop. */
export async function readAllPages<T>(
  path: string,
  read: (path: string) => Promise<{ items: T[]; nextCursor?: string | null }>,
) {
  const items = await followCursor(await read(path), {
    cursorOf: (page) => page.nextCursor,
    itemsOf: (page) => page.items,
    read: (cursor) => read(withParam(path, 'cursor', cursor)),
  });
  return { items };
}
