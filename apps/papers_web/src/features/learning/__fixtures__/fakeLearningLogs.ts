// 학습 로그 프리뷰용 "가짜 원본 로그" 생성기.
// 실제 학습자·로그는 들어 있지 않다. 시드가 고정된 난수로 매번 같은 결과를 만든다.
// 실제 서비스에서는 LMS가 원본을 소유하고 Document가 집계한다(기획서 v8). 이 파일은 화면 확인용이다.

export type RawContent = {
  content_id: string;
  track_name: string;
  difficulty: 'basic' | 'intermediate' | 'advanced';
  content_type: 'video' | 'reading' | 'quiz' | 'lab';
};
export type RawUser = {
  user_id: string;
  activity_level: 'low' | 'mid' | 'high';
  preferred_device_os: 'Web' | 'Android' | 'iOS';
  /** 'YYYY-MM-DD HH:MM:SS' (UTC) */
  join_date: string;
  /** 보호자 전달 동의 (LMS 소유 값의 프리뷰) */
  consent: boolean;
};
export type RawLog = {
  log_id: string;
  event_time: string;
  user_id: string;
  content_id: string;
  event_name:
    | 'course_start'
    | 'video_start'
    | 'progress_update'
    | 'quiz_submit'
    | 'course_complete';
  progress_status: number;
  score: number | null;
  schema_version: string;
  batch_id: string;
  device_os: string;
};
export type FakeLearningLogs = {
  contents: RawContent[];
  users: RawUser[];
  logs: RawLog[];
  noisy: RawLog[];
};

const DAY = 86_400_000;
// DEFAULT: 가짜 데이터 기간·규모. 2025-01-01부터 59일(9주, 마지막 주 3일), 등록 180명 중 150명 활동, 콘텐츠 90개.
export const FAKE_START = Date.UTC(2025, 0, 1);
const DAYS = 59;
const REGISTERED = 180;
const ACTIVE = 150;
// 수집이 비어 있는 날(빗금 칸 확인용).
const GAP_DAYS = new Set([24, 25]);
export const FAKE_TRACKS = [
  '업무자동화',
  '프로그래밍',
  'AI 기초',
  '생성형AI',
  'MLOps',
  '데이터 분석',
  '클라우드',
  '보안',
  '웹개발',
] as const;
const LEVELS = ['basic', 'intermediate', 'advanced'] as const;
const TYPES = ['video', 'reading', 'quiz', 'lab'] as const;
const DEVICES = ['Web', 'Android', 'iOS'] as const;
const ACTIVITIES = ['low', 'mid', 'high'] as const;

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const p2 = (n: number) => String(n).padStart(2, '0');
const stamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
};

export function generateFakeLearningLogs(seed = 20250101): FakeLearningLogs {
  const rnd = seeded(seed);
  const int = (lo: number, hi: number) =>
    lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = <T>(list: readonly T[], weights?: readonly number[]): T => {
    if (!weights) return list[Math.floor(rnd() * list.length)];
    let r = rnd() * weights.reduce((s, w) => s + w, 0);
    for (let i = 0; i < list.length; i++)
      if ((r -= weights[i]) < 0) return list[i];
    return list[list.length - 1];
  };
  const normal = (mean: number, sd: number) =>
    mean +
    sd * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

  const contents: RawContent[] = FAKE_TRACKS.flatMap((track, t) =>
    Array.from({ length: 10 }, (_, i) => ({
      content_id: 'CONTENT_' + String(t * 10 + i + 1).padStart(4, '0'),
      track_name: track,
      difficulty: LEVELS[i < 4 ? 0 : i < 8 ? 1 : 2],
      content_type: pick(TYPES, [4, 3, 2, 1]),
    })),
  );

  const users: RawUser[] = Array.from({ length: REGISTERED }, (_, i) => ({
    user_id: 'learner' + String(i + 1).padStart(3, '0'),
    activity_level: pick(ACTIVITIES, [35, 40, 25]),
    preferred_device_os: pick(DEVICES, [45, 35, 20]),
    join_date: stamp(FAKE_START - int(1, 90) * DAY + int(0, 86_399) * 1000),
    // DEFAULT: 다섯 명 중 한 명은 보호자 동의가 없다(기획서 v8 미니 LMS 시드의 learner05와 같은 비율).
    consent: i % 5 !== 4,
  }));

  type Draft = Omit<RawLog, 'log_id' | 'batch_id' | 'schema_version'> & {
    at: number;
  };
  const drafts: Draft[] = [];
  const dayAt = (day: number) =>
    FAKE_START + day * DAY + int(7, 23) * 3_600_000 + int(0, 3599) * 1000;
  const nextDay = (day: number) => {
    let d = day;
    while (GAP_DAYS.has(d)) d += 1;
    return Math.min(DAYS - 1, d);
  };

  users.slice(0, ACTIVE).forEach((user, u) => {
    const act = ACTIVITIES.indexOf(user.activity_level);
    // 시작 주차는 앞쪽에 몰리고, 3주차 이후 일부가 그만둔다(활동 급감 인사이트 확인용).
    const startWeek = Math.min(8, Math.floor(rnd() ** 2 * 7));
    const span = [int(1, 4), int(3, 6), int(5, 9)][act];
    let endWeek = Math.min(8, startWeek + span);
    if (startWeek <= 2 && endWeek > 3 && rnd() < 0.35) endWeek = 3;
    const from = startWeek * 7;
    const to = Math.min(DAYS - 1, endWeek * 7 + 6);
    if (u % 12 === 0) {
      // 가입일보다 앞선 로그(데이터 품질 확인용)
      user.join_date = stamp(FAKE_START + (from + 3) * DAY);
    }
    const favorite = Array.from({ length: int(1, 3) }, () => int(0, 8));
    const count = [int(2, 4), int(3, 7), int(6, 12)][act];
    const chosen = new Set<number>();
    while (chosen.size < count) {
      const track = rnd() < 0.75 ? pick(favorite) : int(0, 8);
      chosen.add(track * 10 + int(0, 9));
    }
    for (const index of chosen) {
      const content = contents[index];
      const level = LEVELS.indexOf(content.difficulty);
      const device = () =>
        rnd() < 0.8 ? user.preferred_device_os : pick(DEVICES);
      let day = nextDay(int(from, to));
      const push = (
        event: RawLog['event_name'],
        progress: number,
        score: number | null = null,
      ) => {
        drafts.push({
          at: dayAt(day),
          event_time: '',
          user_id: user.user_id,
          content_id: content.content_id,
          event_name: event,
          progress_status: Math.round(progress * 10) / 10,
          score,
          device_os: device(),
        });
        day = nextDay(day + (rnd() < 0.55 ? 0 : int(1, 3)));
      };
      const complete = rnd() < [0.25, 0.45, 0.7][act] * [1.1, 1, 0.85][level];
      const target = complete
        ? 100
        : rnd() < 0.15
          ? int(80, 99)
          : rnd() < 0.7
            ? int(10, 49)
            : int(0, 79);
      push('course_start', 0);
      if (rnd() < 0.9) push('video_start', int(0, 5));
      const steps = int(1, 6);
      for (let s = 1; s <= steps; s++)
        push('progress_update', (target * s) / steps);
      const quizMean = [70, 77, 84][act] - level * 2;
      const score = () =>
        Math.max(40, Math.min(100, Math.round(normal(quizMean, 10))));
      if (
        (complete && rnd() < 0.85) ||
        (!complete && target > 60 && rnd() < 0.3)
      ) {
        const first = score();
        push('quiz_submit', target, first);
        if (rnd() < 0.2)
          push('quiz_submit', target, Math.min(100, first + int(0, 10)));
      }
      if (complete) push('course_complete', 100);
    }
  });

  drafts.sort((a, b) => a.at - b.at || a.user_id.localeCompare(b.user_id));
  const finish = (draft: Draft, i: number, prefix: string): RawLog => {
    const time = stamp(draft.at);
    return {
      log_id: `${prefix}_${String(i + 1).padStart(6, '0')}`,
      event_time: time,
      user_id: draft.user_id,
      content_id: draft.content_id,
      event_name: draft.event_name,
      progress_status: draft.progress_status,
      score: draft.score,
      schema_version: '1.0',
      batch_id: `batch_${time.slice(0, 10).replaceAll('-', '')}_${time.slice(11, 13)}0000`,
      device_os: draft.device_os,
    };
  };
  const logs = drafts.map((draft, i) => finish(draft, i, 'log'));

  // 오염본: 정상 로그에 섞여 들어온 문제 행(유형별로 주마다 몇 건씩).
  const noisy: RawLog[] = [];
  for (let week = 0; week < 9; week++)
    for (let k = 0; k < int(4, 9); k++) {
      const base = logs[int(0, logs.length - 1)];
      const day = Math.min(DAYS - 1, week * 7 + int(0, 6));
      const kind = k % 4;
      noisy.push(
        finish(
          {
            ...base,
            at: dayAt(day),
            user_id: kind === 0 ? 'learner9' + p2(int(10, 99)) : base.user_id,
            content_id:
              kind === 1 ? 'CONTENT_9' + p2(int(10, 99)) : base.content_id,
            score: kind === 2 ? int(101, 140) : base.score,
            progress_status: kind === 3 ? int(101, 150) : base.progress_status,
          },
          noisy.length,
          'noisy',
        ),
      );
    }
  return { contents, users, logs, noisy };
}
