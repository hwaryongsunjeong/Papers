import type { LearningLogRecord } from '@papers/schemas';

export type ChartRecord = Pick<
  LearningLogRecord,
  | 'user_id'
  | 'content_id'
  | 'track_id'
  | 'event_time'
  | 'progress_status'
  | 'score'
> & {
  event_name: LearningLogRecord['event_name'] | 'course_complete';
  content_type: LearningLogRecord['content_type'] | 'reading' | 'lab';
  device_os: string;
  difficulty?: string;
  count?: number;
};
type Criterion = { id: string; question: string; concepts: string[] };
type Archive = {
  days: string[];
  devices: string[];
  events: ChartRecord['event_name'][];
  contents: [string, string, ChartRecord['content_type']][];
  total: number;
  issues: number[];
  criteria: { average: Criterion; ratio: Criterion };
  buckets: [number, number, number, number, number, number, number, number][];
};

export function unpackSample(input: Archive) {
  const dates = input.days.map((day) =>
    new Date(day + 'T00:00:00+09:00').toISOString(),
  );
  const records: ChartRecord[] = input.buckets.map(
    ([day, user, content, device, event, count, progress, tenths]) => {
      const [track_id, difficulty, content_type] = input.contents[content];
      const event_name = input.events[event];
      return {
        event_time: dates[day],
        user_id: 'archive:learner' + String(user + 1).padStart(4, '0'),
        content_id: 'C' + String(content + 1).padStart(3, '0'),
        device_os: input.devices[device],
        track_id,
        difficulty,
        content_type,
        event_name,
        count,
        progress_status: progress,
        score: event_name === 'quiz_submit' ? tenths / 10 / count : null,
      };
    },
  );
  const days = [...input.days].sort();
  return {
    records,
    start: days[0],
    end: days[days.length - 1],
    total: input.total,
    valid: records.reduce((n, r) => n + (r.count ?? 1), 0),
    criteria: input.criteria,
    quality: [
      '미등록 학습자',
      '미등록 콘텐츠',
      '점수 범위 오류',
      '진도 범위 오류',
      '가입 전 기록',
    ].map((label, i) => ({
      label,
      value: input.issues[i],
      share: input.issues[i] / input.total,
    })),
  };
}
export type LearningSample = ReturnType<typeof unpackSample>;
export async function loadSample(signal: AbortSignal) {
  const response = await fetch('/learning-sample', {
    signal,
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok) throw new Error('학습 데이터를 불러오지 못했어요.');
  return unpackSample(await response.json());
}
