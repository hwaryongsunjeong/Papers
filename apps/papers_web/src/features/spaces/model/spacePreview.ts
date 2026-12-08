import {
  readJson,
  storedKeys,
  writeRaw,
  writeRawMany,
} from '@/lib/storage/preview-store';
// Keep persisted color keys stable; use a single light palette in every form.
export const colors = {
  차콜: '#d9dee7',
  버건디: '#e9c8cf',
  청회색: '#c5d9e8',
  갈색: '#e9d9bb',
  녹색: '#cddfc9',
  보라: '#d9cfee',
};
export type Color = keyof typeof colors;
export type Space = {
  name: string;
  color: Color;
  steamAppId: string | null;
  avatar?: string;
  id?: string;
  companyId?: string;
};
const key = 'pb-first-space';
export function saveSpace(space: Space) {
  const previous = readSpace();
  const id = space.id || previous?.id || 'local';
  const next = { ...space, id };
  const entries = readSpaces().filter((item) => (item.id || 'local') !== id);
  // 두 키를 함께 쓰고, 하나라도 실패하면 되돌린 뒤 호출한 쪽에 알린다.
  if (
    !writeRawMany([
      ['pb-spaces', JSON.stringify([...entries, next])],
      [key, JSON.stringify(next)],
    ])
  )
    throw new Error('스페이스를 저장하지 못했어요.');
}
export function readSpace(): Space | null {
  try {
    const item = readJson<Space | null>(key, null);
    return item &&
      typeof item.name === 'string' &&
      Object.hasOwn(colors, item.color)
      ? item
      : null;
  } catch {
    return null;
  }
}
export function readSpaces(): Space[] {
  try {
    const items = readJson<Space[] | null>('pb-spaces', null);
    if (Array.isArray(items))
      return items.filter(
        (item) =>
          typeof item.name === 'string' && Object.hasOwn(colors, item.color),
      );
  } catch {}
  const current = readSpace();
  return current ? [current] : [];
}
export function selectSpace(id: string) {
  const found = readSpaces().find((space) => (space.id || 'local') === id);
  if (found) writeRaw(key, JSON.stringify(found));
}
export function steamId(link: string) {
  try {
    const url = new URL(link);
    return url.origin === 'https://store.steampowered.com' &&
      !url.username &&
      !url.password
      ? (url.pathname.match(/^\/app\/([1-9]\d*)(?:\/|$)/)?.[1] ?? null)
      : null;
  } catch {
    return null;
  }
}

export function deleteSpace() {
  const active = readSpace();
  const id = active?.id || 'local';
  const removed = storedKeys('pb-').filter(
    (entry) =>
      entry.startsWith('pb-ui-' + id + '/') ||
      entry.startsWith('pb-ui-/spaces/' + id + '/') ||
      ['pb-ui-' + id + 'templates', 'pb-ui-' + id + 'blocks'].includes(entry),
  );
  const remaining = readSpaces().filter(
    (space) => (space.id || 'local') !== id,
  );
  writeRawMany([
    ...removed.map((entry): [string, null] => [entry, null]),
    ['pb-spaces', JSON.stringify(remaining)],
    [key, remaining[0] ? JSON.stringify(remaining[0]) : null],
  ]);
}
