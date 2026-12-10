import { expect, it } from 'vitest';
import { createLabSnapshot } from '@/features/ai-lab/utils/report';
import { demoModels } from '@/features/ai-lab/utils/models';
import { departmentStatus } from './departmentStatus';

const doc = (patch: Record<string, unknown>) =>
  ({
    id: String(Math.random()),
    department: 'service',
    kind: 'general',
    status: '작성',
    title: '문서',
    author: '김민서',
    updatedAt: '2026-12-01T10:00:00+09:00',
    reason: '',
    body: '',
    ...patch,
  }) as never;

it('서비스팀은 학습 로그 통합본과 학부모용 리포트를 센다', () => {
  const status = departmentStatus('service', [
    doc({ kind: 'lms_summary', title: '오래된 통합본' }),
    doc({
      kind: 'lms_summary',
      title: '최신 통합본',
      updatedAt: '2026-12-08T10:00:00+09:00',
    }),
    doc({ kind: 'lms_parent', status: '확정' }),
    doc({ kind: 'lms_parent', status: '작성' }),
    doc({ kind: 'general' }),
  ]);
  expect(status).toMatchObject({
    department: 'service',
    summaries: 2,
    parentReports: 2,
    parentConfirmed: 1,
  });
  expect(status.department === 'service' && status.latest?.title).toBe(
    '최신 통합본',
  );
});

it('LAB팀은 보고서 수, 검토 중 수, 최근 보고서의 정확도 순위를 낸다', () => {
  const labReport = createLabSnapshot(demoModels.slice(0, 3), 'a.csv', true);
  const status = departmentStatus('lab', [
    doc({ department: 'lab', kind: 'lab_report', status: '검토' }),
    doc({
      department: 'lab',
      kind: 'lab_report',
      status: '확정',
      updatedAt: '2026-12-09T10:00:00+09:00',
      labReport,
    }),
  ]);
  expect(status).toMatchObject({ department: 'lab', reports: 2, reviewing: 1 });
  if (status.department !== 'lab') throw new Error('lab status expected');
  expect(status.ranking).toHaveLength(3);
  const values = status.ranking.map((m) => m.accuracy);
  expect([...values].sort((a, b) => b - a)).toEqual(values);
});

it('보고서가 없으면 최근 항목과 순위가 비어 있다', () => {
  const status = departmentStatus('lab', []);
  expect(status).toMatchObject({ reports: 0, latest: null, ranking: [] });
});
