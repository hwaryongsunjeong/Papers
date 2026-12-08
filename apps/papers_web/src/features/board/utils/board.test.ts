import { describe, expect, it } from 'vitest';
import {
  boardCard,
  filterBoardDocuments,
  nextDestinations,
  type BoardFiltersValue,
} from './board';
import type { ProductData } from '@/features/workspace/model/ProductProvider';
import type { ServerDocument } from '@/lib/api/client';
const filters: BoardFiltersValue = {
  query: '',
  priority: '전체',
  type: '전체',
  author: '전체',
  date: '전체',
};
const documents = [
  { id: '11/30 일간 보고', title: '일간 보고', status: '작성한 문서' },
  { id: '11월 4주차 주간 보고', title: '주간 보고', status: '작성한 문서' },
];
const remote = {
  id: 'doc',
  authorId: 'writer',
  reviewerId: 'lead',
  status: 'review',
  title: '서버 문서',
  updatedAt: '2026-12-08T10:00:00',
} as ServerDocument;
const product = {
  account: { user: { id: 'lead' } },
  space: { role: 'leader', docs: [remote] },
  members: [
    { id: 'writer', name: '작성자' },
    { id: 'lead', name: '팀장' },
  ],
} as ProductData;
describe('board filtering and movement', () => {
  it('searches expanded preview names, filters dates and preserves seed order', () => {
    expect(
      filterBoardDocuments(
        documents,
        '작성한 문서',
        { ...filters, query: ' 이승열 ' },
        null,
        0,
        false,
      ),
    ).toHaveLength(2);
    expect(
      filterBoardDocuments(
        documents,
        '작성한 문서',
        { ...filters, date: '오늘' },
        null,
        0,
        false,
      ).map((d) => d.id),
    ).toEqual(['11월 4주차 주간 보고']);
    expect(
      filterBoardDocuments(
        documents,
        '작성한 문서',
        { ...filters, priority: '높음' },
        null,
        0,
        false,
      ),
    ).toEqual([documents[1]]);
    expect(documents[0].id).toBe('11/30 일간 보고');
  });
  it('uses server author and updatedAt for filters', () => {
    const docs = [{ id: 'doc', title: '서버 문서', status: '검토대기' }];
    const today = new Date('2026-12-08T00:00:00').getTime();
    expect(
      filterBoardDocuments(
        docs,
        '검토대기',
        { ...filters, author: '작성자', date: '오늘' },
        product,
        today,
        false,
      ),
    ).toHaveLength(1);
    expect(
      filterBoardDocuments(
        docs,
        '검토대기',
        { ...filters, author: '팀장' },
        product,
        today,
        false,
      ),
    ).toHaveLength(0);
    expect(
      filterBoardDocuments(
        docs,
        '검토대기',
        { ...filters, date: '오늘' },
        product,
        today + 86400000,
        false,
      ),
    ).toHaveLength(0);
  });
  it('only exposes approval to the assigned reviewer with leader role', () => {
    expect(nextDestinations('doc', '검토대기', product)).toEqual([
      '확정',
      '반려',
    ]);
    expect(
      nextDestinations('doc', '검토대기', {
        ...product,
        space: { ...product.space!, role: 'member' },
      }),
    ).toEqual([]);
    expect(
      nextDestinations('doc', '검토대기', {
        ...product,
        account: {
          ...product.account,
          user: { id: 'other', name: '', email: '' },
        },
      }),
    ).toEqual([]);
    expect(nextDestinations('missing', '검토대기', product)).toEqual([]);
  });
  it('preserves preview destinations, encoded links and blank titles', () => {
    expect(nextDestinations('x', '반려', null)).toEqual(['검토대기']);
    expect(nextDestinations('x', '확정', null)).toEqual([]);
    expect(
      boardCard(
        { id: 'a/b', title: ' ', status: '작성한 문서' },
        '/spaces/demo',
        null,
      ),
    ).toMatchObject({
      displayTitle: '제목 없음',
      href: '/spaces/demo/docs/a%2Fb/edit',
    });
  });
});
