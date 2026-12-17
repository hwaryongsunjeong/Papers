import type { LearningLogRecord } from '@papers/schemas';

export const eventLabels: Record<LearningLogRecord['event_name'], string> = {
  course_start: '강좌 시작',
  video_start: '영상 시작',
  video_pause: '영상 일시정지',
  video_resume: '영상 재개',
  video_seek: '영상 탐색',
  video_rate_change: '재생 속도 변경',
  video_heartbeat: '영상 시청',
  video_complete: '영상 완료',
  video_replay: '영상 다시 보기',
  progress_update: '진도 갱신',
  quiz_start: '퀴즈 시작',
  quiz_submit: '퀴즈 제출',
  quiz_retry: '퀴즈 재시도',
};

export function kstDate(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

export function kstTime(iso: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/** Latest logs are event-time based; a fixed upper bound keeps pagination stable. */
export function todayRange(now = new Date()) {
  const date = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
  return {
    from: new Date(date + 'T00:00:00+09:00').toISOString(),
    to: now.toISOString(),
  };
}
