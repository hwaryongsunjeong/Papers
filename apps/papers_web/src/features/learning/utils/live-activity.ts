import { eventLabels } from './live-format';
import type { ChartRecord } from './sample';
import { calendarOf, num, pct, shortDate, sum } from './format';
import { kstDay, summarizeLogs } from './live-range';

const dayMs = 86_400_000;
type Observation = {
  learner: string;
  track: string;
  content: string;
  progress: number;
  first: number;
  last: number;
  completed: number | null;
};

/** Count each learner/content pair once within the selection, irrespective of cursor order. */
export function liveActivity(
  rows: ChartRecord[],
  from: string,
  to: string,
  source: 'lms' | 'sample' = 'lms',
) {
  const start = Date.parse(from);
  const length = Math.round((Date.parse(to) - start) / dayMs);
  if (length < 1 || length > 3660)
    throw new Error('조회 기간을 10년 이내로 선택해 주세요.');
  const date = (i: number) => kstDay(start + i * dayMs);
  const weeks = Array.from({ length: Math.ceil(length / 7) }, (_, i) => ({
    start: date(i * 7),
    end: date(Math.min(length - 1, i * 7 + 6)),
  }));
  const cal = calendarOf({ weeks });
  const summary = summarizeLogs(rows);
  const daily = Array.from(
    { length },
    () => new Map<string, [string, number, number]>(),
  );
  const pairs = new Map<string, Observation>();
  const trackIds = summary.tracks.map((t) => t.label);
  const trackIndex = new Map(trackIds.map((id, i) => [id, i]));
  const dayRows = (items: typeof summary.tracks) =>
    items.map((item) => ({ ...item, days: Array<number>(7).fill(0) }));
  const trackDays = dayRows(summary.tracks);
  const eventDays = dayRows(summary.events);
  const eventIndex = new Map(eventDays.map((row) => [row.label, row]));
  const firstWeekday = (cal.dateOf(0).getUTCDay() + 6) % 7;
  for (const row of rows) {
    const day = Math.floor((Date.parse(row.event_time) - start) / dayMs);
    const weekday = (firstWeekday + day) % 7;
    const event =
      row.event_name === 'course_complete'
        ? '학습 완료'
        : eventLabels[row.event_name];
    eventIndex.get(event)!.days[weekday] += row.count ?? 1;
    trackDays[trackIndex.get(row.track_id)!].days[weekday] += row.count ?? 1;
    const id = row.user_id;
    const entry: [string, number, number] = daily[day].get(id) ?? [id, 0, 0];
    entry[1] += row.count ?? 1;
    daily[day].set(id, entry);
    if (row.content_type === 'track') continue;
    const key = JSON.stringify([id, row.track_id, row.content_id]);
    const pair: Observation = pairs.get(key) ?? {
      learner: id,
      track: row.track_id,
      content: row.content_id,
      progress: 0,
      first: day,
      last: day,
      completed: null,
    };
    pair.first = Math.min(day, pair.first);
    pair.last = Math.max(day, pair.last);
    pair.progress = Math.max(pair.progress, row.progress_status);
    if (
      source === 'sample' || row.count !== undefined
        ? row.event_name === 'course_complete'
        : row.event_name === 'quiz_submit' ||
          (row.event_name === 'video_complete' && row.progress_status >= 90)
    )
      pair.completed = Math.min(day, pair.completed ?? day);
    pairs.set(key, pair);
  }
  const bins = Array<number>(10).fill(0);
  const starts = weeks.map(() => 0),
    finishes = weeks.map(() => 0);
  const people = new Map<
    string,
    { id: string; done: number; started: number }
  >();
  const near = [];
  for (const p of pairs.values()) {
    const week = Math.floor(p.first / 7);
    starts[week]++;
    const person = people.get(p.learner) ?? {
      id: p.learner,
      done: 0,
      started: 0,
    };
    person.started++;
    people.set(p.learner, person);
    if (p.completed !== null) {
      person.done++;
      finishes[week]++;
      const entry = daily[p.completed].get(p.learner);
      if (entry) entry[2]++;
    } else {
      bins[Math.min(9, Math.floor(p.progress / 10))]++;
      if (p.progress >= 80)
        near.push({
          learner: p.learner,
          content: p.content,
          track: trackIndex.get(p.track)!,
          progress: p.progress,
          lastDay: p.last,
        });
    }
  }
  const completed = [...people.values()]
    .filter((p) => p.done > 0)
    .sort((a, b) => b.done - a.done);
  near.sort((a, b) => b.progress - a.progress);
  const byDay = daily.map((group) =>
    [...group.values()].sort((a, b) => b[1] - a[1]),
  );
  const active = daily.map((group) => group.size);
  const events = byDay.map((group) =>
    group.reduce((n, item) => n + item[1], 0),
  );
  const scores = summary.days
    .flatMap((day) =>
      day.average === null
        ? []
        : [
            {
              d: Math.round(
                (Date.parse(day.date) - Date.parse(weeks[0].start)) / dayMs,
              ),
              v: day.average,
              in: true,
              tip: shortDate(day.date) + ' · ' + day.average.toFixed(1) + '점',
            },
          ],
    )
    .reverse();
  const done = sum(finishes);
  const peak = active.indexOf(Math.max(...active));
  const stalled = bins.indexOf(Math.max(...bins));
  const insights = [
    {
      label: '활동 추이',
      lead: cal.md(peak) + ' 활동 학습자 ',
      em: num(active[peak]) + '명',
      tail: '',
      detail: `활동일 ${summary.days.length}일 중 최다 · 당일 활동 ${num(events[peak])}건`,
    },
    {
      label: '완료 현황',
      lead: '콘텐츠 완료율 ',
      em: pairs.size ? pct(done / pairs.size) : '—',
      tail: '',
      detail: `전체 학습 ${num(pairs.size)}건 중 ${num(done)}건 완료`,
    },
    {
      label: '멈춘 지점',
      lead: sum(bins) ? '미완료가 가장 많은 구간 ' : '미완료 기록 ',
      em: sum(bins)
        ? `${stalled * 10}~${stalled === 9 ? 100 : stalled * 10 + 9}%`
        : '없음',
      tail: '',
      detail: `진도 80% 이상 미완료 ${num(near.length)}건`,
    },
  ];
  const quality = [
    {
      label: '점수 없는 제출',
      value: summary.totals.quiz_attempts - summary.scored,
    },
    {
      label: '기기 미분류',
      value: rows.reduce(
        (n, r) => n + (r.device_os === 'Other' ? (r.count ?? 1) : 0),
        0,
      ),
    },
    {
      label: '완료 기준 미달 영상',
      value: rows.filter(
        (r) => r.event_name === 'video_complete' && r.progress_status < 90,
      ).length,
    },
  ].map((item) => ({
    ...item,
    share: summary.totals.logs ? item.value / summary.totals.logs : null,
  }));
  return {
    ...summary,
    cal,
    eventsByDay: events,
    byDay,
    active,
    trackIds,
    trackDays,
    eventDays,
    starts,
    finishes,
    done,
    bins,
    near,
    completed,
    scores,
    insights,
    quality,
    total: pairs.size,
    sparks: [
      events,
      active,
      starts.map((n, i) => (n ? finishes[i] / n : null)),
      scores.map((p) => p.v),
    ],
  };
}
export type LiveActivityData = ReturnType<typeof liveActivity>;
