import type { IdentityUser, CreateCalendarEvent } from '@papers/schemas';
export type CalendarAccess = {
  scope: string;
  department_key: string | null;
  owner_user_id: string;
};
export const visibleCalendar = (user: IdentityUser, c: CalendarAccess) =>
  user.is_active &&
  (c.scope === 'personal'
    ? c.owner_user_id === user.id
    : user.role !== 'ADMIN' && c.department_key === user.department_key);
export const managesCalendar = (user: IdentityUser, c: CalendarAccess) =>
  visibleCalendar(user, c) &&
  (c.owner_user_id === user.id || (c.scope === 'team' && user.role === 'LEAD'));
export const managesEvent = (
  user: IdentityUser,
  c: CalendarAccess,
  author: string,
) =>
  visibleCalendar(user, c) &&
  (author === user.id || (c.scope === 'team' && user.role === 'LEAD'));
export const overlaps = (
  a: { start_at: string; end_at: string },
  b: { start_at: string; end_at: string },
) =>
  Date.parse(a.start_at) < Date.parse(b.end_at) &&
  Date.parse(a.end_at) > Date.parse(b.start_at);
function advance(
  value: string,
  rule: 'daily' | 'weekly' | 'monthly',
  n: number,
) {
  const date = new Date(Date.parse(value) + 9 * 3600000);
  if (rule === 'monthly') {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + n);
    const last = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
    date.setUTCDate(Math.min(day, last));
  } else date.setUTCDate(date.getUTCDate() + n * (rule === 'weekly' ? 7 : 1));
  return new Date(date.getTime() - 9 * 3600000).toISOString();
}
/** KST fixed wall time, monthly day clamped independently from the original anchor. */
export function occurrences(input: CreateCalendarEvent) {
  return Array.from({ length: input.repeat?.count ?? 1 }, (_, n) => {
    const start_at = input.repeat
      ? advance(input.start_at, input.repeat.rule, n)
      : input.start_at;
    return {
      ...input,
      start_at,
      end_at: new Date(
        Date.parse(start_at) +
          Date.parse(input.end_at) -
          Date.parse(input.start_at),
      ).toISOString(),
    };
  });
}
