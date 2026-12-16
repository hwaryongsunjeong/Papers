import { z } from 'zod';
export type Period = { kind: 'd7' | 'd30' | 'term'; from: string; to: string };
const day = 86400000,
  kst = 9 * 3600000;
export function kstCutoff(now: Date) {
  const date = new Date(now.getTime() + kst).toISOString().slice(0, 10);
  return new Date(date + 'T00:00:00+09:00');
}
export function periods(
  now: Date,
  termStart?: string,
  termEnd?: string,
): Period[] {
  const cutoff = kstCutoff(now);
  const result: Period[] = [7, 30].map((n) => ({
    kind: n === 7 ? 'd7' : 'd30',
    from: new Date(cutoff.getTime() - n * day).toISOString(),
    to: cutoff.toISOString(),
  }));
  if (termStart || termEnd) {
    const start = z.iso.date().parse(termStart),
      end = z.iso.date().parse(termEnd);
    if (start > end) throw new Error('Invalid term range');
    const from = new Date(start + 'T00:00:00+09:00');
    const to = new Date(
      Math.min(
        new Date(end + 'T00:00:00+09:00').getTime() + day,
        cutoff.getTime(),
      ),
    );
    if (from < to)
      result.push({
        kind: 'term',
        from: from.toISOString(),
        to: to.toISOString(),
      });
  }
  return result;
}
export const sqlTime = (iso: string) =>
  new Date(iso).toISOString().slice(0, 23).replace('T', ' ');
export const isoTime = (sql: string) =>
  new Date(sql.replace(' ', 'T') + 'Z').toISOString();
