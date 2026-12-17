import { documentBodySchema, type CourseReportData } from '@papers/schemas';
export function renderCourseReport(report: CourseReportData) {
  const { analytics: a, evidence, insights, improvements } = report.data;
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
  const body = [
    p(`집계 기간: ${a.period.from} ~ ${a.period.to} (상한 제외)`),
    p(`집계 갱신: ${a.refreshed_at}`),
    p(
      `문장 출처: ${report.data.text_source === 'model' ? '모델 제안' : '템플릿'}`,
    ),
    h('강좌 개요'),
    ...evidence.map((e) => p(e.text)),
    h('단계별 진행'),
    table([
      ['콘텐츠', '도달', '완료', '해당 단계까지 모두 완료'],
      ...a.stages.map((s) => [
        s.title,
        String(s.reached_learners),
        String(s.completed_learners),
        String(s.remaining_learners),
      ]),
    ]),
    h('영상 관측'),
    p(
      '미완료 위치는 마지막 heartbeat 관측 위치이며 영구 이탈을 뜻하지 않습니다.',
    ),
    ...a.videos.flatMap((v) => [
      p(v.content_id),
      table([
        ['구간(초)', '관측 시청자', '미완료 마지막 위치', '되감기'],
        ...v.buckets.map((b) => [
          `${b.from_sec}~${b.to_sec}`,
          String(b.observed_viewers),
          String(b.unfinished_learners),
          String(b.backward_seeks),
        ]),
      ]),
    ]),
    h('문항별 결과'),
    table([
      ['문항', '응답', '정답', '정답률'],
      ...a.questions.map((q) => [
        q.prompt,
        String(q.responses),
        String(q.correct_responses),
        q.correct_rate === null ? '없음' : q.correct_rate + '%',
      ]),
    ]),
    h('후기 항목'),
    table([
      ['항목', '긍정 후기', '부정 후기'],
      ...a.reviews.aspects.map((r) => [
        r.aspect_key,
        String(r.positive_reviews),
        String(r.negative_reviews),
      ]),
    ]),
    h('근거와 검토 제안'),
    ...insights.flatMap((i) => [
      p(evidence.find((e) => e.id === i.evidence_id)!.text),
      p('원인 가설(미확정): ' + i.hypothesis),
      p('검토 제안: ' + i.suggestion),
    ]),
    h('개선 기록'),
    ...improvements.map((i) =>
      p(
        `${i.action_date} · ${i.status === 'completed' ? '완료' : '예정'} · ${i.action}`,
      ),
    ),
  ];
  return {
    version: 1,
    sections: [{ heading: '', blocks: documentBodySchema.parse(body) }],
  };
}
