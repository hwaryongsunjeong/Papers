/** Matches the Document API limit on reference ids. */
export const referenceLimit = 100;

/** Keeps everyone already chosen and fills only the remaining places. */
export const selectAll = (selected: string[], ids: string[], limit: number) => [
  ...selected,
  ...ids
    .filter((id) => !selected.includes(id))
    .slice(0, Math.max(0, limit - selected.length)),
];

export function togglePerson(selected: string[], id: string, limit: number) {
  if (limit === 1) return [id];
  if (selected.includes(id)) return selected.filter((value) => value !== id);
  return selected.length < limit ? [...selected, id] : selected;
}
