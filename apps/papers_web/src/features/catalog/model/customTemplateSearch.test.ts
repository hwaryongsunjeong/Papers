import { expect, it } from 'vitest';
import { customTemplateSearchEntries } from '@/features/catalog/model/customTemplateSearch';

it('같은 제목의 사용자 템플릿도 스페이스와 ID를 유지해 해당 갤러리로 연결한다', () => {
  const stores: Record<string, string> = {
    'pb-ui-demo/custom-templates': JSON.stringify([
      {
        id: 'custom:night-a',
        name: '12월 야간 배포 전용',
        description: '야간 점검 양식',
        body: '첫 번째 본문',
      },
    ]),
    'pb-ui-block-puzzle/custom-templates': JSON.stringify([
      {
        id: 'custom:night-b',
        name: '12월 야간 배포 전용',
        description: '퍼즐 배포 양식',
        body: '두 번째 본문',
      },
    ]),
  };
  const rows = customTemplateSearchEntries(
    ['demo', 'block-puzzle'],
    (key) => stores[key] ?? null,
  );
  expect(rows).toHaveLength(2);
  expect(rows.map((row) => row.url)).toEqual([
    '/spaces/demo/templates?q=custom%3Anight-a',
    '/spaces/block-puzzle/templates?q=custom%3Anight-b',
  ]);
  expect(
    rows.every((row) => row.searchText.includes('12월 야간 배포 전용')),
  ).toBe(true);
  expect(rows[0].searchText).toContain('custom:night-a');
  expect(rows[1].searchText).toContain('퍼즐 배포 양식');
});

it('현재 검색 가능한 스페이스만 읽고 이전 이름 기반 템플릿을 같은 ID로 연결한다', () => {
  const readKeys: string[] = [];
  const rows = customTemplateSearchEntries(['demo'], (key) => {
    readKeys.push(key);
    return JSON.stringify(['과거 배포 양식']);
  });
  expect(readKeys).toEqual(['pb-ui-demo/custom-templates']);
  expect(rows[0].title).toBe('과거 배포 양식');
  expect(new URL(rows[0].url, 'http://localhost').searchParams.get('q')).toBe(
    'custom:과거 배포 양식',
  );
});

it('한 스페이스의 손상된 저장값 때문에 다른 스페이스의 템플릿을 숨기지 않는다', () => {
  const rows = customTemplateSearchEntries(['demo', 'prototype'], (key) =>
    key.includes('demo') ? '{broken' : JSON.stringify(['프로토타입 양식']),
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].spaceId).toBe('prototype');
});
