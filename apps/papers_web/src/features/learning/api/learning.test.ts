import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { documentCreatedMessage } from '../hooks/useLearningActions';
import {
  createPreviewLearningDocument,
  type LearningDocumentRequest,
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
  const summary: LearningDocumentRequest = {
    kind: 'lms_summary',
    range: '1~9주차',
    scope: '전체',
  };
  const parent = (consent: boolean): LearningDocumentRequest => ({
    kind: 'lms_parent',
    learnerId: 'learner001',
    consent,
  });

  it('요청 종류에 맞는 문서를 만든다', async () => {
    const now = new Date(2026, 11, 14);
    const doc = await createPreviewLearningDocument(parent(true), now);
    expect(doc.kind).toBe('lms_parent');
    expect(doc.title).toContain('learner001 학습 리포트');
    expect((await createPreviewLearningDocument(summary, now)).title).toContain(
      '학습 로그 통합본',
    );
  });

  it('동의 없는 학부모용 문서는 전송이 막혔다고 알린다', async () => {
    const doc = await createPreviewLearningDocument(parent(false));
    expect(documentCreatedMessage(doc, parent(false))).toContain(
      '보호자 동의가 없어 학부모 전송은 막혀 있어요.',
    );
  });

  it('동의가 있거나 통합본이면 전송 차단 안내가 없다', async () => {
    const doc = await createPreviewLearningDocument(parent(true));
    expect(documentCreatedMessage(doc, parent(true))).not.toContain('동의');
    const sum = await createPreviewLearningDocument(summary);
    expect(documentCreatedMessage(sum, summary)).not.toContain('동의');
  });
});
