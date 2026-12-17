import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { courseReportDataSchema } from '@papers/schemas';
import { computeCourses } from '../course-analytics/compute.js';
import { courseFixture } from '../course-analytics/fixture.js';
import { periods } from '../dashboard/period.js';
import { evidenceFor } from '../course-reports/generator.js';
import { courseCsvRows } from '../course-reports/csv.js';
import { renderCourseReport } from '../course-reports/render.js';
import {
  exportCsv,
  exportHtml,
  parseSnapshot,
  ExportFailure,
} from './render.js';
function fixture() {
  const now = new Date('2026-12-16T00:00:00Z'),
    analytics = computeCourses(
      courseFixture(),
      periods(now)[0],
      randomUUID(),
      now.toISOString(),
    )[0];
  const report = courseReportDataSchema.parse({
    kind: 'lms_course',
    version: 1,
    data: {
      generated_at: now.toISOString(),
      text_source: 'template',
      analytics,
      evidence: evidenceFor(analytics),
      insights: [],
      improvements: [
        {
          id: randomUUID(),
          content_id: null,
          action: '=SUM(A1)\n"한글, 기록"',
          action_date: '2026-12-10',
          status: 'planned',
        },
      ],
    },
  });
  return {
    report,
    snapshot: parseSnapshot({
      version: 1,
      document_id: randomUUID(),
      source_version: 1,
      kind: 'lms_course',
      title: '확정 보고서',
      body: renderCourseReport(report),
      report_data: report,
    }),
  };
}
it('exports every analysis section with explicit units, denominators and missing data', () => {
  const { report, snapshot } = fixture(),
    rows = courseCsvRows(report, snapshot.title);
  expect(rows).toContainEqual([2, 1, 50, 3, 2, 50, 1, 4]);
  expect(rows).toContainEqual(['q1', 'qq1', '1+1?', 2, 1, 50, 0, 0]);
  expect(rows).toContainEqual(['v1', 30, 60, 3, 2, 66.67, 1, 0.33]);
  expect(rows).toContainEqual(['pace', 1, 0]);
  const csv = exportCsv(snapshot);
  expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  expect(csv.toString()).toContain('"\'=SUM(A1)\n""한글, 기록"""');
  expect(csv.toString()).not.toMatch(/guardian_email|검증 학습자|user_id/);
  expect(csv.toString()).toContain('데이터 커버리지');
});
it('keeps absent values distinct from numeric zero', () => {
  const { snapshot, report } = fixture();
  report.data.analytics.course.average_rating = null;
  report.data.analytics.course.reviews = 0;
  snapshot.report_data = report;
  expect(exportCsv(snapshot).toString()).toContain(
    '"2","1","50","3","2","50","0",""',
  );
});
it('PDF preserves saved blocks even when regenerated renderers would change', () => {
  const { snapshot } = fixture();
  snapshot.body.sections[0].blocks = [
    {
      type: 'paragraph',
      content: '미리보기 고정 본문 <script>unsafe</script>',
    },
  ];
  const html = exportHtml(snapshot);
  expect(html).toContain('미리보기 고정 본문 &lt;script&gt;');
  expect(html).not.toContain('<script>');
  expect(html).not.toContain('단계별 진행');
});
it('malformed or different report payloads are permanent CSV render failures', () => {
  const { snapshot } = fixture();
  for (const report_data of [
    null,
    { kind: 'lms_parent', version: 1, data: {} },
    { kind: 'lms_course', version: 2, data: {} },
  ]) {
    try {
      exportCsv({ ...snapshot, report_data });
      throw Error('must reject');
    } catch (error) {
      expect(error).toBeInstanceOf(ExportFailure);
      expect((error as ExportFailure).permanent).toBe(true);
    }
  }
});
