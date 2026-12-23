import type { ChartRecord } from './sample';
import { eventLabels } from './live-format';

const dayMs = 86_400_000;
export const kstDay = (ms: number) =>
  new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);

export function dateRange(start: string, end: string) {
  const midnight = (day: string) => Date.parse(day + 'T00:00:00+09:00');
  const first = midnight(start),
    last = midnight(end);
  if (
    ![first, last].every(Number.isFinite) ||
    first > last ||
    kstDay(first) !== start ||
    kstDay(last) !== end ||
    end === '9999-12-31'
  )
    return null;
  return {
    from: new Date(first).toISOString(),
    to: new Date(last + dayMs).toISOString(),
  };
}

export function periodDates(period: { from: string; to: string }) {
  return {
    start: kstDay(Date.parse(period.from)),
    end: kstDay(Date.parse(period.to) - 1),
  };
}

export function summarizeLogs(rows: readonly ChartRecord[]) {
  const users = new Map<
    string,
    { events: number; scores: number; sum: number; videos: Set<string> }
  >();
  const days = new Map<
    string,
    { count: number; users: Set<string>; sum: number; scores: number }
  >();
  const events = new Map<string, number>(),
    tracks = new Map<string, number>(),
    devices = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, count: number) =>
    map.set(key, (map.get(key) ?? 0) + count);
  let logs = 0,
    videos = 0,
    attempts = 0,
    sum = 0,
    scored = 0;
  for (const row of rows) {
    const date = kstDay(Date.parse(row.event_time));
    const day = days.get(date) ?? {
      count: 0,
      users: new Set<string>(),
      sum: 0,
      scores: 0,
    };
    const user = users.get(row.user_id) ?? {
      events: 0,
      scores: 0,
      sum: 0,
      videos: new Set<string>(),
    };
    const count = row.count ?? 1;
    logs += count;
    day.count += count;
    day.users.add(row.user_id);
    days.set(date, day);
    user.events += count;
    users.set(row.user_id, user);
    add(
      events,
      row.event_name === 'course_complete'
        ? '학습 완료'
        : eventLabels[row.event_name],
      count,
    );
    add(tracks, row.track_id, count);
    add(devices, row.device_os, count);
    if (row.event_name === 'video_start' && !user.videos.has(row.content_id)) {
      user.videos.add(row.content_id);
      videos++;
    }
    if (row.event_name !== 'quiz_submit') continue;
    attempts += count;
    if (row.score === null) continue;
    scored += count;
    sum += row.score * count;
    user.sum += row.score * count;
    user.scores += count;
    day.sum += row.score * count;
    day.scores += count;
  }
  const rank = (map: Map<string, number>) =>
    [...map]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  return {
    totals: {
      logs,
      learners: users.size,
      video_views: videos,
      quiz_attempts: attempts,
    },
    average: scored ? sum / scored : null,
    scored,
    learners: [...users].map(([user_id, u]) => ({
      user_id,
      events: u.events,
      average_score: u.scores ? u.sum / u.scores : null,
    })),
    days: [...days]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, d]) => ({
        date,
        count: d.count,
        learners: d.users.size,
        average: d.scores ? d.sum / d.scores : null,
      })),
    events: rank(events),
    tracks: rank(tracks),
    devices: rank(devices),
  };
}
export type LogSummary = ReturnType<typeof summarizeLogs>;

/** Presets use completed Korea days, just like Document's daily rollup. */
export function presetRange(today: string, preset: 'd7' | 'd30') {
  const cutoff = Date.parse(today + 'T00:00:00+09:00');
  return {
    from: new Date(cutoff - dayMs * (preset === 'd7' ? 7 : 30)).toISOString(),
    to: new Date(cutoff).toISOString(),
  };
}
