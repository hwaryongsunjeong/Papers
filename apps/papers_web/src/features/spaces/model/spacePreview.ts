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
  const original = sessionStorage.getItem('pb-spaces');
  sessionStorage.setItem('pb-spaces', JSON.stringify([...entries, next]));
  try {
    sessionStorage.setItem(key, JSON.stringify(next));
  } catch (error) {
    if (original === null) sessionStorage.removeItem('pb-spaces');
    else sessionStorage.setItem('pb-spaces', original);
    throw error;
  }
  window.dispatchEvent(new Event('pb-storage'));
}
export function readSpace(): Space | null {
  try {
    const item = JSON.parse(sessionStorage.getItem(key) ?? 'null');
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
    const items = JSON.parse(sessionStorage.getItem('pb-spaces') || 'null');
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
  if (found) {
    sessionStorage.setItem(key, JSON.stringify(found));
    window.dispatchEvent(new Event('pb-storage'));
  }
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
  for (const entry of Object.keys(sessionStorage)) {
    if (
      entry.startsWith('pb-ui-' + id + '/') ||
      entry.startsWith('pb-ui-/spaces/' + id + '/') ||
      ['pb-ui-' + id + 'templates', 'pb-ui-' + id + 'blocks'].includes(entry)
    )
      sessionStorage.removeItem(entry);
  }
  const remaining = readSpaces().filter(
    (space) => (space.id || 'local') !== id,
  );
  sessionStorage.setItem('pb-spaces', JSON.stringify(remaining));
  if (remaining[0]) sessionStorage.setItem(key, JSON.stringify(remaining[0]));
  else sessionStorage.removeItem(key);
  window.dispatchEvent(new Event('pb-storage'));
}
