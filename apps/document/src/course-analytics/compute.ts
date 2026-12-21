import {
  courseAnalyticsSchema,
  type CourseAnalytics,
  type LmsReference,
  type LmsLearningEnvelope,
  type LmsReviewEvent,
} from '@papers/schemas';
import { lifecycle } from '../learning/lifecycle.js';
import { type Period } from '../dashboard/period.js';
import { progressOf } from '../dashboard/aggregate.js';
export type Log = Extract<
  LmsLearningEnvelope,
  { type: 'lms.learning_log.recorded' }
>['payload'];
export type Detail = Extract<
  LmsLearningEnvelope,
  { type: 'lms.learning_detail.recorded' }
>['payload'];
type Ref = LmsReference['data'];
export type MetricLog = Pick<
  Log,
  | 'log_id'
  | 'event_time'
  | 'user_id'
  | 'track_id'
  | 'content_id'
  | 'content_type'
  | 'event_name'
  | 'progress_status'
  | 'score'
>;
export type AnalyticsInput = {
  removedTracks?: ReadonlySet<string>;
  references: Ref[];
  logs: Log[];
  details: Detail[];
  reviews: LmsReviewEvent[];
  completions: { user_id: string; track_id: string; completed_at: string }[];
};
export const ratio = (n: number, d: number) =>
  d ? Math.round((n / d) * 10000) / 100 : null;
const unique = (values: string[]) => new Set(values).size;
export type MetricDetail = Pick<Detail, 'playback' | 'answers'>;
export type IndexedInput = Omit<AnalyticsInput, 'logs' | 'details'> & {
  logs: MetricLog[];
  details: ReadonlyMap<string, MetricDetail>;
};
export function computeCourses(
  input: AnalyticsInput | IndexedInput,
  period: Period,
  generation: string,
  refreshed_at: string,
): CourseAnalytics[] {
  const before = input.logs.every((l) => l.event_time < period.to)
    ? input.logs
    : input.logs.filter((l) => l.event_time < period.to);
  const within = (time: string) => time >= period.from && time < period.to;
  const details = Array.isArray(input.details)
    ? new Map(input.details.map((d) => [d.log_id, d]))
    : input.details;
  const sections = new Map(
    input.references
      .filter((r) => r.kind === 'section')
      .map((r) => [r.section_id, r]),
  );
  const tracks = input.references.filter((r) => r.kind === 'track');
  const contents = input.references.filter(
    (r): r is Extract<Ref, { kind: 'content' }> =>
      r.kind === 'content' && r.content_type !== 'track',
  );
  const catalog = new Map(contents.map((c) => [c.content_id, c]));
  const learners = new Set(
    input.references.filter((r) => r.kind === 'learner').map((r) => r.user_id),
  );
  // Fail the generation instead of silently dropping unmatched logs or inventing ordering.
  for (const c of contents) {
    const s = c.section_id ? sections.get(c.section_id) : undefined;
    if (!s || s.track_id !== c.track_id || c.position === null)
      throw Error('COURSE_REFERENCE_INCOMPLETE');
  }
  const starts = new Map(
    tracks.map((track) => [track.track_id, new Map<string, string>()]),
  );
  for (const l of before) {
    if (l.event_name !== 'course_start') continue;
    const byUser = starts.get(l.track_id);
    if (!byUser) throw Error('COURSE_REFERENCE_INCOMPLETE');
    const previous = byUser.get(l.user_id);
    if (!previous || l.event_time < previous)
      byUser.set(l.user_id, l.event_time);
  }
  for (const l of before) {
    const c = catalog.get(l.content_id);
    if (
      !learners.has(l.user_id) ||
      !starts.get(l.track_id)?.has(l.user_id) ||
      (l.content_type !== 'track' &&
        (!c || c.track_id !== l.track_id || c.content_type !== l.content_type))
    )
      throw Error('COURSE_REFERENCE_INCOMPLETE');
  }
  const state = (track: (typeof tracks)[number]) =>
    lifecycle(
      Boolean(input.removedTracks?.has(track.track_id)),
      track.retired_at,
    );
  const visible = tracks.filter(
    (track) =>
      state(track) === 'active' || starts.get(track.track_id)!.size > 0,
  );
  const output: CourseAnalytics[] = visible.map((track) => {
    const all = before
      .filter((l) => l.track_id === track.track_id)
      .sort(
        (a, b) =>
          a.event_time.localeCompare(b.event_time) ||
          a.log_id.localeCompare(b.log_id),
      );
    const logs =
      all.length && within(all[0].event_time)
        ? all
        : all.filter((l) => within(l.event_time));
    const ordered = contents
      .filter((c) => c.track_id === track.track_id)
      .sort(
        (a, b) =>
          sections.get(a.section_id!)!.position -
            sections.get(b.section_id!)!.position ||
          a.position! - b.position! ||
          a.content_id.localeCompare(b.content_id),
      );
    const cohort = new Set<string>();
    for (const [user, start] of starts.get(track.track_id)!)
      if (within(start)) cohort.add(user);
    const completions = new Map<string, Map<string, string>>();
    for (const l of all)
      if (
        (l.event_name === 'video_complete' && l.progress_status >= 90) ||
        l.event_name === 'quiz_submit'
      ) {
        const byUser = completions.get(l.user_id) ?? new Map<string, string>();
        if (!byUser.has(l.content_id)) byUser.set(l.content_id, l.event_time);
        completions.set(l.user_id, byUser);
      }
    let completed = 0;
    for (const user of cohort) {
      const previous =
        input.completions.find(
          (c) =>
            c.user_id === user &&
            c.track_id === track.track_id &&
            c.completed_at < period.to,
        )?.completed_at ?? null;
      if (
        progressOf(
          [...(completions.get(user)?.values() ?? [])],
          ordered.length,
          previous,
        ).completedAt
      )
        completed++;
    }
    const stages = ordered.map((c, index) => ({
      content_id: c.content_id,
      title: c.title,
      content_type: c.content_type as 'video' | 'quiz',
      section_id: c.section_id!,
      position: index + 1,
      reached_learners: unique(
        all
          .filter((l) => l.content_id === c.content_id && cohort.has(l.user_id))
          .map((l) => l.user_id),
      ),
      completed_learners: [...cohort].filter((u) =>
        completions.get(u)?.has(c.content_id),
      ).length,
      remaining_learners: [...cohort].filter((u) =>
        ordered
          .slice(0, index + 1)
          .every((prior) => completions.get(u)?.has(prior.content_id)),
      ).length,
    }));
    let expected = 0;
    let missing = 0;
    const invalidIds = new Set<string>();
    const usable = (id: string) =>
      invalidIds.has(id) ? undefined : details.get(id);
    for (const l of logs) {
      if (l.content_type !== 'video' && l.event_name !== 'quiz_submit')
        continue;
      expected++;
      const d = details.get(l.log_id);
      if (!d) {
        missing++;
        continue;
      }
      if (
        (l.content_type === 'video' && !d.playback) ||
        (l.event_name === 'quiz_submit' && !d.answers)
      ) {
        invalidIds.add(l.log_id);
        continue;
      }
      const content = catalog.get(l.content_id)!;
      if (
        d.playback &&
        content.duration_sec &&
        (d.playback.position_sec > content.duration_sec ||
          (d.playback.prev_position_sec ?? 0) > content.duration_sec)
      ) {
        invalidIds.add(l.log_id);
        continue;
      }
      if (
        d.answers?.some(
          (a) =>
            !input.references.some(
              (r) =>
                r.kind === 'question' &&
                r.question_id === a.question_id &&
                r.content_id === l.content_id,
            ),
        )
      )
        throw Error('COURSE_QUESTION_REFERENCE_INCOMPLETE');
    }
    const videos = ordered
      .filter((c) => c.content_type === 'video')
      .map((c) => {
        const users = new Set<string>();
        // DEFAULT: 30-second bins, matching the course dashboard design. Heartbeats are observations, not continuous watch-time.
        if (c.duration_sec && c.duration_sec > 300000)
          throw Error('COURSE_DURATION_TOO_LARGE');
        const buckets = c.duration_sec
          ? Array.from({ length: Math.ceil(c.duration_sec / 30) }, (_, i) => ({
              from_sec: i * 30,
              to_sec: Math.min((i + 1) * 30, c.duration_sec!),
              observed_viewers: 0,
              unfinished_rate: null as number | null,
              rewinds_per_viewer: null as number | null,
              unfinished_learners: 0,
              backward_seeks: 0,
            }))
          : [];
        const bin = (position: number) =>
          Math.min(buckets.length - 1, Math.floor(position / 30));
        // Events are chronological. A missing last heartbeat must clear any
        // earlier position, even though it contributes no bucket observation.
        const last = new Map<string, number | null>();
        const viewers = buckets.map(() => new Set<string>());
        for (const l of logs) {
          if (l.content_id !== c.content_id) continue;
          users.add(l.user_id);
          const p = usable(l.log_id)?.playback;
          if (l.event_name === 'video_heartbeat') {
            const index =
              p && c.duration_sec && p.position_sec <= c.duration_sec
                ? bin(p.position_sec)
                : null;
            last.set(l.user_id, index);
            if (index !== null) viewers[index].add(l.user_id);
          }
          if (
            l.event_name === 'video_seek' &&
            p &&
            p.prev_position_sec !== null &&
            p.position_sec < p.prev_position_sec &&
            c.duration_sec &&
            p.prev_position_sec <= c.duration_sec
          )
            buckets[bin(p.position_sec)].backward_seeks++;
        }
        const unfinished = [...users].filter(
          (u) => !completions.get(u)?.has(c.content_id),
        );
        let located = 0;
        for (const user of unfinished) {
          const index = last.get(user);
          if (index != null) {
            buckets[index].unfinished_learners++;
            located++;
          }
        }
        for (let i = 0; i < buckets.length; i++) {
          const b = buckets[i];
          b.observed_viewers = viewers[i].size;
          b.unfinished_rate = ratio(b.unfinished_learners, b.observed_viewers);
          b.rewinds_per_viewer = b.observed_viewers
            ? Math.round((b.backward_seeks / b.observed_viewers) * 100) / 100
            : null;
        }
        return {
          content_id: c.content_id,
          duration_sec: c.duration_sec,
          viewers: users.size,
          unfinished_viewers: unfinished.length,
          located_unfinished_viewers: located,
          buckets,
        };
      });
    const questions = input.references
      .filter(
        (r): r is Extract<Ref, { kind: 'question' }> =>
          r.kind === 'question' &&
          ordered.some(
            (c) => c.content_id === r.content_id && c.content_type === 'quiz',
          ),
      )
      .map((q) => {
        const answers = logs
          .filter(
            (l) =>
              l.content_id === q.content_id && l.event_name === 'quiz_submit',
          )
          .flatMap((l) => usable(l.log_id)?.answers ?? [])
          .filter((a) => a.question_id === q.question_id);
        const correct = answers.filter((a) => a.is_correct).length;
        return {
          content_id: q.content_id,
          question_id: q.question_id,
          prompt: q.prompt,
          responses: answers.length,
          correct_responses: correct,
          correct_rate: ratio(correct, answers.length),
          unanswered: answers.filter((a) => a.selected_choice_index === null)
            .length,
          choices: q.choices.map((c) => ({
            ...c,
            responses: answers.filter(
              (a) => a.selected_choice_index === c.choice_index,
            ).length,
            incorrect_responses: answers.filter(
              (a) =>
                a.selected_choice_index === c.choice_index && !a.is_correct,
            ).length,
          })),
          unmapped_responses: answers.filter(
            (a) =>
              a.selected_choice_index !== null &&
              !q.choices.some(
                (c) => c.choice_index === a.selected_choice_index,
              ),
          ).length,
        };
      });
    // Reviews are latest copies selected by original creation period, not historical revisions.
    const reviews = input.reviews.filter(
      (r) => r.track_id === track.track_id && within(r.source_created_at),
    );
    const analysis = {
      pending: 0,
      failed: 0,
      completed: 0,
      positive: 0,
      negative: 0,
      neutral: 0,
    };
    const aspects = new Map<
      string,
      {
        aspect_key: string;
        positive_reviews: number;
        negative_reviews: number;
      }
    >();
    for (const r of reviews) {
      analysis[r.analysis.status]++;
      if (r.analysis.status === 'completed') {
        if (r.analysis.sentiment) analysis[r.analysis.sentiment]++;
        const seen = new Set<string>();
        for (const m of r.mentions) {
          const k = m.aspect_key + ':' + m.polarity;
          if (seen.has(k)) continue;
          seen.add(k);
          const a = aspects.get(m.aspect_key) ?? {
            aspect_key: m.aspect_key,
            positive_reviews: 0,
            negative_reviews: 0,
          };
          if (m.polarity === 'positive') a.positive_reviews++;
          else a.negative_reviews++;
          aspects.set(m.aspect_key, a);
        }
      }
    }
    const quizzes = logs.filter(
      (l) => l.event_name === 'quiz_submit' && l.score !== null,
    );
    const avg = (values: number[]) =>
      values.length
        ? Math.round(
            (values.reduce((a, b) => a + b, 0) / values.length) * 100,
          ) / 100
        : null;
    return courseAnalyticsSchema.parse({
      definition_version: 1,
      generation,
      period,
      refreshed_at,
      course: {
        // Keep the stored active snapshot identical to the original contract.
        ...(state(track) === 'active' ? {} : { lifecycle: state(track) }),
        track_id: track.track_id,
        title: track.title,
        category_id: track.category_id,
        category_name: track.category_name,
        difficulty: track.difficulty,
        cohort_learners: cohort.size,
        completed_learners: completed,
        completion_rate: ratio(completed, cohort.size),
        active_learners: unique(logs.map((l) => l.user_id)),
        quiz_attempts: quizzes.length,
        average_quiz_score: avg(quizzes.map((q) => q.score!)),
        reviews: reviews.length,
        average_rating: avg(reviews.map((r) => r.rating)),
      },
      category_benchmark: {
        cohort_learners: 0,
        completed_learners: 0,
        completion_rate: null,
      },
      stages,
      videos,
      questions,
      reviews: {
        rating_distribution: [1, 2, 3, 4, 5].map((rating) => ({
          rating,
          count: reviews.filter((r) => r.rating === rating).length,
        })),
        analysis,
        aspects: [...aspects.values()].sort((a, b) =>
          a.aspect_key.localeCompare(b.aspect_key),
        ),
      },
      coverage: {
        detail_expected: expected,
        detail_received: expected - invalidIds.size - missing,
        missing_details: missing,
        invalid_details: invalidIds.size,
        reviews_updated_after_cutoff: reviews.filter(
          (r) => r.source_updated_at >= period.to,
        ).length,
      },
    });
  });
  for (const o of output) {
    const peers = output.filter(
      (p) =>
        p.course.category_id === o.course.category_id &&
        p.course.difficulty === o.course.difficulty,
    );
    const n = peers.reduce((s, p) => s + p.course.cohort_learners, 0),
      c = peers.reduce((s, p) => s + p.course.completed_learners, 0);
    o.category_benchmark = {
      cohort_learners: n,
      completed_learners: c,
      completion_rate: ratio(c, n),
    };
  }
  return output;
}
