// Keep generated labels stable across filters. Never send a display alias to the API.
export function learnerDisplay(id: string, name?: string) {
  const clean = displayTitle(name ?? '');
  if (
    clean &&
    clean !== id &&
    !clean.includes('학습자') &&
    !/^(?:학생|수강생|learner|student)[\s_-]*\d*$/i.test(clean)
  )
    return clean;
  if (!/^(?:archive:learner|learner|show\d+u|student)\d+$/i.test(id) && !name)
    return id;
  const family = '김이박최정강조윤장임한오서신권황안송전홍';
  const first = '서지하도유수예준민현연은채다재시태승주정';
  const last = '윤우준원아현은영진호린빈연민희율경인혁훈';
  const index = Number(id.match(/\d+$/)?.[0] ?? 0);
  const seed = id.startsWith('archive:')
    ? index
    : Array.from(id).reduce((n, c) => (31 * n + c.charCodeAt(0)) >>> 0, 0);
  const n = (seed * 3571 + 173) % 8000;
  const middle = first[Math.floor(n / 20) % 20];
  const end = last[Math.floor(n / 400)];
  return family[n % 20] + middle + (middle === end ? '서' : end);
}

export function displayTitle(value: string) {
  return value
    .replace(/(?:\[시연(?:용)?\]|\(시연(?:용)?\)|시연(?:용)?)[\s·:_-]*/g, '')
    .trim();
}
