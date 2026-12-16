import {
  documentBodySchema,
  learningReportDataSchema,
  type DocumentBlock,
  type LearningDashboardResponse,
  type LearningReportData,
  type learningReportQuizSchema,
} from '@papers/schemas';
import type { z } from 'zod';
const date = (iso: string) =>
  new Date(Date.parse(iso) + 9 * 3600000)
    .toISOString()
    .slice(0, 10)
    .replaceAll('-', '.');
export function reportData(
  snapshot: LearningDashboardResponse,
  kind: 'lms_summary' | 'lms_parent',
  quizzes: z.infer<typeof learningReportQuizSchema>[],
  now: string,
): LearningReportData {
  const learners = snapshot.learners.map(
    ({ consent_granted: _consent, ...learner }) => learner,
  );
  const common = {
    period: snapshot.period,
    refreshed_at: snapshot.refreshed_at,
    generated_at: now,
  };
  // DEFAULT: v8 fixed report content; factual sentences only, no AI assessment.
  if (kind === 'lms_summary')
    return learningReportDataSchema.parse({
      kind,
      version: 1,
      data: {
        ...common,
        totals: snapshot.totals,
        learners,
        tracks: snapshot.tracks,
      },
    });
  if (learners.length !== 1)
    throw new Error('Parent report requires one learner');
  const learner = learners[0];
  const narrative = `${learner.name} 학습자는 기간 내 영상 ${learner.video_views}개를 시청하고 퀴즈에 ${learner.quiz_attempts}회 응시했습니다. ${learner.average_score === null ? '기록된 퀴즈 점수가 없습니다.' : `평균 점수는 ${learner.average_score}점입니다.`}`;
  return learningReportDataSchema.parse({
    kind,
    version: 1,
    data: { ...common, learner, quizzes, narrative },
  });
}
export function renderReport(report: LearningReportData) {
  const p = (content: string) => ({ type: 'paragraph', content });
  const h = (content: string) => ({
    type: 'heading',
    props: { level: 2 },
    content,
  });
  const table = (cells: string[][]) => ({
    type: 'table',
    content: { type: 'tableContent', rows: cells.map((cells) => ({ cells })) },
  });
  const score = (value: number | null) =>
    value === null ? '점수 없음' : `${value}점`;
  const data = report.data;
  const title =
    report.kind === 'lms_summary'
      ? `학습 로그 통합본 — ${date(data.generated_at)}`
      : `${report.data.learner.name.slice(0, 90)} 학습 리포트 — ${date(data.generated_at)}`;
  const body: DocumentBlock[] = [
    p(
      `학습 기간: ${date(data.period.from)} ~ ${date(new Date(Date.parse(data.period.to) - 1).toISOString())} (한국 시간)`,
    ),
    p(`집계 갱신: ${data.refreshed_at}`),
  ];
  if (report.kind === 'lms_summary') {
    body.push(
      h('학습자별 학습 현황'),
      table([
        ['이름', '이벤트 수', '영상 시청 수', '퀴즈 응시 수', '평균 점수'],
        ...report.data.learners.map((l) => [
          l.name,
          String(l.events),
          String(l.video_views),
          String(l.quiz_attempts),
          score(l.average_score),
        ]),
      ]),
      h('강좌별 진도'),
      p('기간 내 최초 수강을 시작한 학습자를 기준으로 집계합니다.'),
      table([
        ['강좌', '수강자 수', '완강자 수', '평균 진도'],
        ...report.data.tracks.map((t) => [
          t.title,
          String(t.learners),
          String(t.completed),
          `${t.average_progress}%`,
        ]),
      ]),
    );
  } else {
    const { learner, quizzes, narrative } = report.data;
    body.push(
      h(learner.name),
      p(narrative),
      h('수강 강좌와 진도'),
      table([
        ['강좌', '진도', '완강 여부'],
        ...learner.progress.map((t) => [
          t.title,
          `${t.progress}%`,
          t.completed ? '완강' : '학습 중',
        ]),
      ]),
      h('퀴즈 점수'),
      table([
        ['강좌', '퀴즈', '응시일', '점수'],
        ...quizzes.map((q) => [
          q.track_title,
          q.title,
          date(q.submitted_at),
          score(q.score),
        ]),
      ]),
      p(`평균 점수: ${score(learner.average_score)}`),
    );
  }
  return { title, body: documentBodySchema.parse(body) };
}
