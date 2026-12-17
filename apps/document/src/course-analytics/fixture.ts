// Synthetic fixture shared by unit and isolated SQL/HTTP checks; no real learner data.
import { randomUUID } from 'node:crypto';
import type { AnalyticsInput, Log, Detail } from './compute.js';
export function courseFixture(): AnalyticsInput {
  const references: AnalyticsInput['references'] = [
    ...['u1', 'u2', 'old'].map((user_id) => ({
      kind: 'learner' as const,
      user_id,
      name: '검증 학습자',
      guardian_email: 'test@example.com',
      consent: {
        granted: false,
        version: 1,
        updated_at: '2026-12-01T00:00:00.000Z',
      },
    })),
    ...['t1', 't2'].map((track_id) => ({
      kind: 'track' as const,
      track_id,
      title: '검증 강좌 ' + track_id,
      category_id: 'math',
      category_name: '수학',
      difficulty: 'basic' as const,
    })),
    {
      kind: 'section',
      section_id: 's1',
      track_id: 't1',
      title: '단원',
      position: 1,
    },
    ...['v1', 'q1'].map((content_id, i) => ({
      kind: 'content' as const,
      content_id,
      track_id: 't1',
      section_id: 's1',
      content_type: (i ? 'quiz' : 'video') as 'quiz' | 'video',
      title: content_id,
      difficulty: 'basic' as const,
      position: i + 1,
      duration_sec: i ? null : 120,
    })),
    {
      kind: 'question',
      question_id: 'qq1',
      content_id: 'q1',
      position: 1,
      prompt: '1+1?',
      choices: [
        { choice_index: 0, text: '2' },
        { choice_index: 1, text: '3' },
      ],
    },
  ];
  const logs: Log[] = [],
    details: Detail[] = [];
  const add = (
    user: string,
    content: string,
    event: Log['event_name'],
    day: number,
    second: number,
    score: number | null = null,
    progress = 0,
  ) => {
    const stamp = new Date(Date.UTC(2026, 11, day, 0, 0, second)).toISOString();
    const l: Log = {
      log_id: randomUUID(),
      user_id: user,
      track_id: 't1',
      content_id: content,
      event_name: event,
      event_time: stamp,
      received_at: stamp,
      content_type:
        content === 't1' ? 'track' : content === 'v1' ? 'video' : 'quiz',
      score,
      progress_status: progress,
      schema_version: '1.0',
      batch_id: null,
      device_os: 'Other',
    };
    logs.push(l);
    return l;
  };
  add('old', 't1', 'course_start', 1, 0);
  add('u1', 't1', 'course_start', 10, 0);
  add('u1', 't1', 'course_start', 11, 0);
  add('u2', 't1', 'course_start', 10, 0);
  for (const [u, d] of [
    ['u1', 10],
    ['u2', 10],
    ['old', 10],
  ] as const) {
    const l = add(u, 'v1', 'video_heartbeat', d, 1);
    details.push({
      log_id: l.log_id,
      playback: { position_sec: 45, prev_position_sec: null, playback_rate: 1 },
      answers: null,
    });
  }
  const seek = add('u2', 'v1', 'video_seek', 10, 2);
  details.push({
    log_id: seek.log_id,
    playback: { position_sec: 35, prev_position_sec: 70, playback_rate: 1 },
    answers: null,
  });
  add('u1', 'v1', 'video_complete', 10, 3, null, 90); // missing detail; completion still known
  for (const [second, choice, score] of [
    [4, 1, 0],
    [5, 0, 100],
  ] as const) {
    const l = add('u1', 'q1', 'quiz_submit', 10, second, score);
    details.push({
      log_id: l.log_id,
      playback: null,
      answers: [
        {
          question_id: 'qq1',
          selected_choice_index: choice,
          is_correct: choice === 0,
        },
      ],
    });
  }
  add('u2', 'q1', 'quiz_submit', 16, 1, 100); // outside cutoff
  const reviews: AnalyticsInput['reviews'] = [
    {
      review_id: randomUUID(),
      user_id: 'u1',
      track_id: 't1',
      rating: 4,
      text: '좋아요',
      completed_at_review: true,
      source_version: 1,
      source_created_at: '2026-12-10T00:00:00.000Z',
      source_updated_at: '2026-12-16T00:00:00.000Z',
      analysis: {
        status: 'completed',
        sentiment: 'positive',
        sentiment_score: 0.8,
        model_name: 'test',
        model_version: '1',
        analyzed_at: '2026-12-16T00:00:00.000Z',
      },
      mentions: [
        {
          aspect_key: 'pace',
          polarity: 'positive',
          keyword: '좋아요',
          content_id: null,
        },
        {
          aspect_key: 'pace',
          polarity: 'positive',
          keyword: '속도',
          content_id: null,
        },
      ],
    },
  ];
  return { references, logs, details, reviews, completions: [] };
}
