/** Expand static Tailwind recipes once and keep only deliberate context markers. */
export function resolveStyles(
  value: string | undefined,
  recipes: Readonly<Record<string, string>>,
  utilityOnly: ReadonlySet<string> = new Set(),
) {
  const tokens = (value ?? '').split(/\s+/).filter(Boolean);
  return [
    ...new Set(
      tokens.flatMap((name) => [
        ...(utilityOnly.has(name) &&
        name in recipes &&
        !recipes[name].includes('.' + name)
          ? []
          : [name]),
        ...(recipes[name]?.split(/\s+/) ?? []),
      ]),
    ),
  ].join(' ');
}
