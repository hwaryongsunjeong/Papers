import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { departmentDocumentSchema } from '@/features/department/schemas/board';
import { previewLearning } from '../__fixtures__/previewLearning';
import { parseFilter } from '../utils/filters';
import { calendarOf } from '../utils/format';
import { buildParentReport, buildSummaryReport } from '../utils/reports';
import {
  documentCreatedMessage,
  learningDocumentTitle,
  learningReportDocument,
} from './documents';
import {
  learnerDetailsQuery,
  learningDashboardQuery,
  type LearningScope,
} from './learning';

const preview = (
  identity: string,
  state: 'ready' | 'loading' | 'error' | 'empty' = 'ready',
): LearningScope => ({ mode: 'preview', identity, state });
const server = (userId: string): LearningScope => ({ mode: 'server', userId });
const fetchDashboard = (scope: LearningScope) =>
  new QueryClient().fetchQuery(learningDashboardQuery(scope));

describe('학습 로그 쿼리 키', () => {
  it('프리뷰 신원이 다르면 집계 캐시를 나눈다', () => {
    expect(
      learningDashboardQuery(preview('STAFF:service')).queryKey,
    ).not.toEqual(learningDashboardQuery(preview('LEAD:service')).queryKey);
  });

  it('프리뷰 상태가 다르면 집계 캐시를 나눈다', () => {
    expect(
      learningDashboardQuery(preview('STAFF:service')).queryKey,
    ).not.toEqual(
      learningDashboardQuery(preview('STAFF:service', 'empty')).queryKey,
    );
  });

  it('프리뷰 신원이 다르면 학습자 상세 캐시를 나눈다', () => {
    expect(learnerDetailsQuery(preview('STAFF:service')).queryKey).not.toEqual(
      learnerDetailsQuery(preview('LEAD:service')).queryKey,
    );
  });

  it('서버 모드는 사용자마다 캐시를 나눈다', () => {
    expect(learningDashboardQuery(server('a')).queryKey).not.toEqual(
      learningDashboardQuery(server('b')).queryKey,
    );
    expect(learnerDetailsQuery(server('a')).queryKey).not.toEqual(
      learnerDetailsQuery(server('b')).queryKey,
    );
  });

  it('집계와 학습자 상세는 서로 다른 키를 쓴다', () => {
    expect(learningDashboardQuery(server('a')).queryKey).not.toEqual(
      learnerDetailsQuery(server('a')).queryKey,
    );
    expect(
      learningDashboardQuery(preview('STAFF:service')).queryKey,
    ).not.toEqual(learnerDetailsQuery(preview('STAFF:service')).queryKey);
  });
});

describe('프리뷰 상태', () => {
  it('빈 상태는 로그·학습자가 없는 집계를 돌려준다', async () => {
    const data = await fetchDashboard(preview('STAFF:service', 'empty'));
    expect(data.learners).toHaveLength(0);
    expect(data.overview.cells).toHaveLength(0);
    expect(data.overview.meta.totalLogs).toBe(0);
  });

  it('오류 상태는 실패한다', async () => {
    await expect(
      fetchDashboard(preview('STAFF:service', 'error')),
    ).rejects.toThrow('학습 로그를 불러오지 못했어요.');
  });

  it('기본 상태는 학습자가 있는 집계를 돌려준다', async () => {
    const data = await fetchDashboard(preview('STAFF:service'));
    expect(data.learners.length).toBeGreaterThan(0);
  });
});

describe('문서 만들기(프리뷰)', () => {
  const now = new Date(2026, 11, 14, 9);
  const { dashboard, details } = previewLearning();
  const cal = calendarOf(dashboard.overview);
  const summary = buildSummaryReport({
    overview: dashboard.overview,
    learners: dashboard.learners,
    details,
    filter: parseFilter(
      new URLSearchParams(),
      dashboard.overview,
      dashboard.learners,
    ),
    cal,
    now,
  });
  const parent = (consent: boolean) =>
    buildParentReport({
      overview: dashboard.overview,
      learner: {
        ...dashboard.learners.find((a) => a.id === 'learner001')!,
        consent,
      },
      details,
      cal,
      now,
    });

  it('문서 종류에 맞는 제목을 만든다', () => {
    expect(learningDocumentTitle(parent(true))).toBe(
      'learner001 학습 리포트 — 2026.12.14',
    );
    expect(learningDocumentTitle(summary)).toBe(
      '학습 로그 통합본 — 2026.12.14',
    );
  });

  it('동의 없는 학부모용 문서는 전송이 막혔다고 알린다', () => {
    expect(documentCreatedMessage(parent(false))).toContain(
      '보호자 동의가 없어 학부모 전송은 막혀 있어요.',
    );
  });

  it('동의가 있거나 통합본이면 전송 차단 안내가 없다', () => {
    expect(documentCreatedMessage(parent(true))).not.toContain('동의');
    expect(documentCreatedMessage(summary)).not.toContain('동의');
  });

  it('서비스팀 직원·팀장은 칸반 확정 열에 들어가는 수정 불가 문서를 만든다', () => {
    for (const report of [summary, parent(false)]) {
      const doc = learningReportDocument(
        { role: 'LEAD', department: 'service' },
        report,
        'doc-1',
      )!;
      expect(doc).toMatchObject({
        id: 'doc-1',
        department: 'service',
        kind: report.kind,
        status: '확정',
        learningReport: report,
        author: '김민서',
      });
      // 부서 문서 저장소에 넣어도 스냅샷이 그대로 남는다
      const parsed = departmentDocumentSchema.safeParse(doc);
      expect(parsed.success && parsed.data.learningReport).toEqual(report);
    }
  });

  it('대표와 LAB팀은 만들 수 없다', () => {
    expect(
      learningReportDocument({ role: 'ADMIN', department: null }, summary, 'x'),
    ).toBeNull();
    expect(
      learningReportDocument(
        { role: 'STAFF', department: 'lab' },
        summary,
        'x',
      ),
    ).toBeNull();
  });
});
