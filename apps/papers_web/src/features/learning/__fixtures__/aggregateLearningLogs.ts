// 가짜 원본 로그 → 대시보드 응답 모양 집계 (프리뷰 전용).
// 실제 서비스에서는 Document 서비스가 LMS 이벤트 사본으로 같은 값을 만든다.
// 규칙은 2026-12-08 실데이터 집계 스크립트와 같다: 주차 = 첫 로그 날짜부터 7일씩,
// 학습자·콘텐츠 쌍은 첫 이벤트의 주차·기기에 귀속하고 도달한 최고 단계를 센다.
import {
  learningMetrics,
  type LearnerDetails,
  type LearningDashboardData,
} from '../schemas/learning';
import type { FakeLearningLogs, RawLog } from './fakeLearningLogs';

const DAY = 86_400_000;
const LEVELS = ['basic', 'intermediate', 'advanced'];
const DEVICES = ['Web', 'Android', 'iOS'];
const ACTIVITIES = ['low', 'mid', 'high'];
const TYPES = ['video', 'reading', 'quiz', 'lab'];
const EVENTS = [
  'course_start',
  'video_start',
  'progress_update',
  'quiz_submit',
  'course_complete',
];
const RANK: Record<string, number> = {
  course_start: 0,
  video_start: 1,
  progress_update: 1,
  quiz_submit: 2,
  course_complete: 3,
};
const M = (name: (typeof learningMetrics)[number]) =>
  learningMetrics.indexOf(name);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const round1 = (v: number) => Math.round(v * 10) / 10;
const contentNo = (id: string) => Number(id.replace(/\D/g, ''));
type Cell4 = [number, number, number, number];

type Pair = {
  key: string;
  user: string;
  contentId: string;
  max: number;
  progress: number;
  first: number;
  last: number;
  events: number;
  doneDay: number | null;
  doneDevice: string;
  seen: Set<string>;
};

export function aggregateLearningLogs(input: FakeLearningLogs): {
  dashboard: LearningDashboardData;
  details: LearnerDetails;
} {
  const contents = new Map(input.contents.map((c) => [c.content_id, c]));
  const users = new Map(input.users.map((u) => [u.user_id, u]));
  const trackCount = new Map<string, number>();
  for (const c of contents.values())
    trackCount.set(c.track_name, (trackCount.get(c.track_name) ?? 0) + 1);
  const tracks = [...trackCount.keys()].sort(
    (a, b) =>
      trackCount.get(b)! - trackCount.get(a)! || a.localeCompare(b, 'ko'),
  );
  const dayOf = (log: RawLog) =>
    Date.parse(log.event_time.slice(0, 10) + 'T00:00:00Z');
  const days = input.logs.map(dayOf);
  const firstDay = Math.min(...days);
  const lastDay = Math.max(...days);
  const offset = (day: number) => Math.round((day - firstDay) / DAY);
  const weekOf = (day: number) => Math.floor((day - firstDay) / (7 * DAY));
  const weekCount = weekOf(lastDay) + 1;
  const dayCount = offset(lastDay) + 1;
  const weeks = Array.from({ length: weekCount }, (_, w) => {
    const start = firstDay + w * 7 * DAY;
    return { start: iso(start), end: iso(Math.min(start + 6 * DAY, lastDay)) };
  });
  const dims = (contentId: string, device: string) => {
    const c = contents.get(contentId)!;
    return [
      tracks.indexOf(c.track_name),
      LEVELS.indexOf(c.difficulty),
      DEVICES.indexOf(device),
    ];
  };

  const cells = new Map<string, number[]>();
  const cell = (key: string) => {
    let v = cells.get(key);
    if (!v) cells.set(key, (v = new Array(learningMetrics.length).fill(0)));
    return v;
  };
  const dailyCells = new Map<string, number[]>();
  const learnersByWeek = Array.from(
    { length: weekCount },
    () => new Set<string>(),
  );
  const learnersByDay = Array.from(
    { length: dayCount },
    () => new Set<string>(),
  );
  const pairs = new Map<string, Pair>();
  const beforeJoin = new Array(weekCount).fill(0);
  const beforeJoinLearners = new Set<string>();
  const learnerCells = new Map<string, Set<string>>();

  input.logs.forEach((log, i) => {
    const day = days[i];
    const week = weekOf(day);
    const [t, l, d] = dims(log.content_id, log.device_os);
    learnersByWeek[week].add(log.user_id);
    (
      learnerCells.get(log.user_id) ??
      learnerCells.set(log.user_id, new Set()).get(log.user_id)!
    ).add([week, t, l, d].join('|'));
    learnersByDay[offset(day)].add(log.user_id);
    const dk = [offset(day), t, l, d].join('|');
    (dailyCells.get(dk) ?? dailyCells.set(dk, [0, 0]).get(dk)!)[0] += 1;
    const values = cell([week, t, l, d].join('|'));
    values[M('events')] += 1;
    values[M('evStart') + EVENTS.indexOf(log.event_name)] += 1;
    if (log.score !== null) {
      values[M('scoreSum')] += log.score;
      values[M('scoreCount')] += 1;
    }
    const pk = log.user_id + '|' + log.content_id;
    let pair = pairs.get(pk);
    if (!pair)
      pairs.set(
        pk,
        (pair = {
          key: [week, t, l, d].join('|'),
          user: log.user_id,
          contentId: log.content_id,
          max: -1,
          progress: 0,
          first: day,
          last: day,
          events: 0,
          doneDay: null,
          doneDevice: log.device_os,
          seen: new Set(),
        }),
      );
    pair.max = Math.max(pair.max, RANK[log.event_name]);
    pair.progress = Math.max(pair.progress, log.progress_status);
    pair.last = Math.max(pair.last, day);
    pair.events += 1;
    pair.seen.add(log.event_name);
    if (
      log.event_name === 'course_complete' &&
      (pair.doneDay === null || day < pair.doneDay)
    ) {
      pair.doneDay = day;
      pair.doneDevice = log.device_os;
    }
    const joined = Date.parse(
      users.get(log.user_id)!.join_date.replace(' ', 'T') + 'Z',
    );
    if (joined > Date.parse(log.event_time.replace(' ', 'T') + 'Z')) {
      beforeJoin[week] += 1;
      beforeJoinLearners.add(log.user_id);
    }
  });

  for (const pair of pairs.values()) {
    const values = cells.get(pair.key)!;
    values[M('pairs')] += 1;
    if (pair.max >= 1) values[M('reachVideo')] += 1;
    if (pair.max >= 2) values[M('reachQuiz')] += 1;
    if (pair.max >= 3) values[M('reachComplete')] += 1;
    if (pair.doneDay === null) continue;
    const [t, l, d] = dims(pair.contentId, pair.doneDevice);
    const dk = [offset(pair.doneDay), t, l, d].join('|');
    (dailyCells.get(dk) ?? dailyCells.set(dk, [0, 0]).get(dk)!)[1] += 1;
  }

  const factor = (keyOf: (p: Pair) => string | undefined, keys: string[]) => {
    const map = new Map(keys.map((k) => [k, [0, 0] as [number, number]]));
    for (const p of pairs.values()) {
      const entry = map.get(keyOf(p) ?? '');
      if (!entry) continue;
      entry[0] += 1;
      if (p.max >= 3) entry[1] += 1;
    }
    return keys.map((k) => map.get(k)!);
  };
  const stalled = new Array(10).fill(0);
  const nearComplete: LearningDashboardData['overview']['insights']['nearComplete'] =
    [];
  for (const p of pairs.values()) {
    if (p.max >= 3) continue;
    const progress = Math.min(100, p.progress);
    stalled[Math.min(9, Math.floor(progress / 10))] += 1;
    if (progress >= 80) {
      const c = contents.get(p.contentId)!;
      nearComplete.push({
        learner: p.user,
        content: p.contentId,
        track: tracks.indexOf(c.track_name),
        level: LEVELS.indexOf(c.difficulty),
        progress: round1(progress),
        lastDay: offset(p.last),
      });
    }
  }
  nearComplete.sort((a, b) => b.progress - a.progress || b.lastDay - a.lastDay);

  const quality = {
    unknownLearner: new Array(weekCount).fill(0),
    unknownContent: new Array(weekCount).fill(0),
    scoreOutOfRange: new Array(weekCount).fill(0),
    progressOutOfRange: new Array(weekCount).fill(0),
  };
  for (const row of input.noisy) {
    const week = Math.min(weekCount - 1, Math.max(0, weekOf(dayOf(row))));
    if (!users.has(row.user_id)) quality.unknownLearner[week] += 1;
    if (!contents.has(row.content_id)) quality.unknownContent[week] += 1;
    if (row.score !== null && (row.score < 0 || row.score > 100))
      quality.scoreOutOfRange[week] += 1;
    if (row.progress_status < 0 || row.progress_status > 100)
      quality.progressOutOfRange[week] += 1;
  }

  const active = new Set(input.logs.map((log) => log.user_id));
  const details = buildLearnerDetails(input, pairs, {
    firstDay,
    weekCount,
    tracks,
    offset,
    weekOf,
    days,
  });
  const dashboard: LearningDashboardData = {
    overview: {
      meta: {
        totalLogs: input.logs.length,
        learners: active.size,
        contents: contents.size,
        registeredLearners: users.size,
      },
      weeks,
      weeklyLearners: learnersByWeek.map((s) => s.size),
      tracks,
      cells: [...cells.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, values]) => [
          ...key.split('|').map(Number),
          ...values.map((v, i) => (i === M('scoreSum') ? round1(v) : v)),
        ]),
      quality,
      insights: {
        activityFactor: factor(
          (p) => users.get(p.user)?.activity_level,
          ACTIVITIES,
        ),
        trackFactor: factor(
          (p) => contents.get(p.contentId)?.track_name,
          tracks,
        ),
        stalled,
        nearComplete,
        beforeJoin,
        beforeJoinLearners: beforeJoinLearners.size,
        inactiveRegistered: users.size - active.size,
      },
      daily: {
        cells: [...dailyCells.entries()]
          .map(([key, values]) => [...key.split('|').map(Number), ...values])
          .sort(
            (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3],
          ),
        learners: learnersByDay.map((s) => s.size),
      },
    },
    learners: summarize(input, pairs, details, tracks, learnerCells),
  };
  return { dashboard, details };
}

function buildLearnerDetails(
  input: FakeLearningLogs,
  pairs: Map<string, Pair>,
  ctx: {
    firstDay: number;
    weekCount: number;
    tracks: string[];
    offset: (day: number) => number;
    weekOf: (day: number) => number;
    days: number[];
  },
): LearnerDetails {
  const learners: LearnerDetails['learners'] = {};
  const of = (user: string) =>
    (learners[user] ??= {
      weekEvents: new Array(ctx.weekCount).fill(0),
      weekDone: new Array(ctx.weekCount).fill(0),
      scores: [],
      contents: [],
      contentDaily: [],
      daily: [],
      eventTypes: EVENTS.map(() => new Array(ctx.weekCount).fill(0)),
      funnel: [0, 0, 0, 0],
    });
  const daily = new Map<string, Map<number, [number, number, number]>>();
  const contentDaily = new Map<string, Map<string, [number, number, number]>>();
  const dayEntry = (user: string, day: number) => {
    const map = daily.get(user) ?? daily.set(user, new Map()).get(user)!;
    return map.get(day) ?? map.set(day, [0, 0, 0]).get(day)!;
  };
  input.logs.forEach((log, i) => {
    const d = of(log.user_id);
    const week = ctx.weekOf(ctx.days[i]);
    const off = ctx.offset(ctx.days[i]);
    d.weekEvents[week] += 1;
    d.eventTypes[EVENTS.indexOf(log.event_name)][week] += 1;
    dayEntry(log.user_id, off)[0] += 1;
    const cd =
      contentDaily.get(log.user_id) ??
      contentDaily.set(log.user_id, new Map()).get(log.user_id)!;
    const ck = [
      off,
      contentNo(log.content_id),
      DEVICES.indexOf(log.device_os),
    ].join('|');
    const cv = cd.get(ck) ?? cd.set(ck, [0, 0, 0]).get(ck)!;
    cv[0] += 1;
    cv[1] = Math.max(cv[1], log.progress_status);
    cv[2] = Math.max(cv[2], RANK[log.event_name]);
    if (log.score !== null) {
      d.scores.push([off, log.score, contentNo(log.content_id)]);
      dayEntry(log.user_id, off)[2] += 1;
    }
  });
  for (const p of pairs.values()) {
    const d = of(p.user);
    d.contents.push([
      contentNo(p.contentId),
      p.max,
      round1(Math.min(100, p.progress)),
      ctx.offset(p.first),
      ctx.offset(p.last),
      p.events,
      p.doneDay === null ? -1 : ctx.offset(p.doneDay),
      p.doneDay === null ? -1 : DEVICES.indexOf(p.doneDevice),
    ]);
    const steps = [
      'course_start',
      'video_start',
      'quiz_submit',
      'course_complete',
    ];
    steps.forEach((s, i) => p.seen.has(s) && (d.funnel[i] += 1));
    if (p.doneDay !== null) {
      d.weekDone[ctx.weekOf(p.doneDay)] += 1;
      dayEntry(p.user, ctx.offset(p.doneDay))[1] += 1;
    }
  }
  for (const [user, map] of daily)
    of(user).daily = [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([o, [e, c, q]]) => [o, e, c, q]);
  for (const [user, map] of contentDaily)
    of(user).contentDaily = [...map.entries()]
      .map(([key, [events, progress, stage]]) => {
        const [o, c, device] = key.split('|').map(Number);
        const p = round1(Math.min(100, progress));
        return [o, c, events, p, device, stage] as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
      })
      .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[4] - b[4]);
  for (const d of Object.values(learners))
    d.contents.sort((a, b) => b[4] - a[4] || b[2] - a[2]);
  return {
    contents: Object.fromEntries(
      input.contents.map((c) => [
        String(contentNo(c.content_id)),
        [
          TYPES.indexOf(c.content_type),
          LEVELS.indexOf(c.difficulty),
          ctx.tracks.indexOf(c.track_name),
        ],
      ]),
    ),
    learners,
  };
}

function summarize(
  input: FakeLearningLogs,
  pairs: Map<string, Pair>,
  details: LearnerDetails,
  tracks: string[],
  learnerCells: Map<string, Set<string>>,
): LearningDashboardData['learners'] {
  const users = new Map(input.users.map((u) => [u.user_id, u]));
  return Object.entries(details.learners)
    .map(([id, d]) => {
      const user = users.get(id);
      const own = [...pairs.values()].filter((p) => p.user === id);
      const byTrack = new Map<
        number,
        { track: number; started: number; completed: number; sum: number }
      >();
      for (const p of own) {
        const content = input.contents.find(
          (c) => c.content_id === p.contentId,
        )!;
        const track = tracks.indexOf(content.track_name);
        const entry =
          byTrack.get(track) ??
          byTrack
            .set(track, { track, started: 0, completed: 0, sum: 0 })
            .get(track)!;
        entry.started += 1;
        if (p.max >= 3) entry.completed += 1;
        entry.sum += Math.min(100, p.progress);
      }
      const activeDays = d.daily.map((x) => x[0]);
      return {
        id,
        activity: ACTIVITIES.indexOf(user?.activity_level ?? ''),
        device: DEVICES.indexOf(user?.preferred_device_os ?? ''),
        events: d.weekEvents.reduce((s, v) => s + v, 0),
        firstDay: Math.min(...activeDays),
        lastDay: Math.max(...activeDays),
        started: own.length,
        completed: own.filter((p) => p.max >= 3).length,
        quizzes: d.scores.length,
        scoreSum: round1(d.scores.reduce((s, q) => s + q[1], 0)),
        weeks: d.weekEvents.reduce(
          (mask, v, w) => (v ? mask | (1 << w) : mask),
          0,
        ),
        cells: [...(learnerCells.get(id) ?? [])]
          .map((key) => key.split('|').map(Number) as Cell4)
          .sort(
            (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3],
          ),
        tracks: [...byTrack.values()]
          .sort((a, b) => b.started - a.started)
          .map((t) => ({
            track: t.track,
            started: t.started,
            completed: t.completed,
            progress: Math.round(t.sum / t.started),
          })),
        recentScores: d.scores.slice(-8).map((q) => q[1]),
        consent: user?.consent ?? false,
      };
    })
    .sort((a, b) => b.events - a.events || a.id.localeCompare(b.id));
}
