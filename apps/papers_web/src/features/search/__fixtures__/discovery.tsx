'use client';

import {
  BarChart3,
  Check,
  MessageCircle,
  Undo2,
  UserRound,
  Users,
} from 'lucide-react';

import {
  blocks,
  people,
  templateCatalog,
} from '@/features/workspace/__fixtures__/fixtures';

export const emptyCustomLibrary = '{"localName":null,"templates":[]}';
export const entries = [
  ['문서', '11월 5주차 주간 보고', '/spaces/demo/docs/demo'],
  [
    '문서',
    '로딩 시간 최적화 개선 보고',
    '/spaces/demo/docs/' + encodeURIComponent('로딩 시간 최적화 개선 보고'),
  ],
  [
    '문서',
    '서버 점검 결과 보고',
    '/spaces/block-puzzle/docs/' + encodeURIComponent('서버 점검 결과 보고'),
  ],
  ['보고서', '11월 4주 유저 반응 보고서', '/spaces/demo/reports/week4'],
  ...blocks.map((t) => [
    '블록',
    t,
    '/spaces/demo/blocks?q=' + encodeURIComponent(t),
  ]),
  ...people.map((t) => ['구성원', t, '/spaces/demo/members']),
  ...templateCatalog.map((t) => [
    '템플릿',
    t.name,
    '/spaces/demo/templates?q=' + encodeURIComponent(t.id),
  ]),
];
export const snippets: Record<string, string> = {
  '로딩 시간 최적화 개선 보고':
    '첫 화면 진입 기준 평균 로딩 시간이 4.1초에서 2.6초로 줄었다. 저사양 기기는 추가 측정이 필요하다.',
  '11월 5주차 주간 보고':
    '이번 주 이슈: 로딩 시간 관련 부정 리뷰가 늘었고, 개선안은 검토 중이다.',
  '서버 점검 결과 보고':
    '점검 이후 로딩 시간이 일시적으로 길어졌다는 문의가 접수되었다.',
  '11월 4주 유저 반응 보고서':
    '급상승 부정 속성 1위: 로딩 시간 (지난주 14건 → 이번 주 33건)',
  '개선 보고':
    '문제 상황, 원인 분석, 개선안 순서로 정리해요. 로딩 시간 같은 성능 이슈에 쓰기 좋아요.',
};
export const metadata: Record<
  string,
  { iso: string; display: string; author: string }
> = {
  '로딩 시간 최적화 개선 보고': {
    iso: '2026-12-01T09:40:00+09:00',
    display: '12/1 오전 9:40',
    author: '안지호',
  },
  '11월 5주차 주간 보고': {
    iso: '2026-11-30T09:00:00+09:00',
    display: '11/30',
    author: '안지호',
  },
  '11월 4주 유저 반응 보고서': {
    iso: '2026-11-27T18:00:00+09:00',
    display: '11/27',
    author: '자동 생성',
  },
  '서버 점검 결과 보고': {
    iso: '2026-11-19T09:00:00+09:00',
    display: '11/19',
    author: '이세준',
  },
};
export const kinds = ['전체', '문서', '보고서', '템플릿', '블록', '구성원'];
export type Selection = {
  tab: string;
  space: string;
  status: string;
  sort: string;
};
export const notificationIcons = {
  review: UserRound,
  comment: MessageCircle,
  rejected: Undo2,
  member: Users,
  report: BarChart3,
  confirmed: Check,
};
