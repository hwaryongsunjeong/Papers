import { educationTemplates } from './educationSeed';
import { industryTemplates } from '@/features/catalog/utils/industryTemplates';
const categoryColors: Record<string, [string, string]> = {
  '게임 기획': ['#6E44E0', '#F1ECFE'],
  '개발·QA': ['#2B6CB0', '#EAF3FB'],
  '라이브 운영': ['#1F8A45', '#E8F7EC'],
  '공통 업무': ['#52525B', '#F2F2F4'],
  '인사·운영': ['#9A6700', '#FEF6E4'],
};
export const legacyTemplateCatalog = [
  {
    id: 'weekly-report',
    name: '주간 보고',
    kind: '주간 보고',
    label: '주간 보고',
    description:
      '이번 주 진행한 일과 이슈, 다음 주 계획을 정리하는 기본 양식이에요.',
    author: 'Papers',
    color: '#6E44E0',
    background: '#F1ECFE',
    previewSections: [
      '이번 주 요약',
      '진행한 일',
      '이슈와 지원 요청',
      '다음 주 계획',
    ],
    uses: 48,
    aliases: [],
  },
  {
    id: 'daily-report',
    name: '일간 보고',
    kind: '일간 보고',
    label: '일간 보고',
    description: '오늘 진행한 일과 이슈를 공유하고 내일 할 일을 정리해요.',
    author: 'Papers',
    color: '#3F3F46',
    background: '#F2F2F4',
    previewSections: ['오늘 진행한 일', '이슈와 지원 요청', '내일 계획'],
    uses: 212,
    aliases: [],
  },
  {
    id: 'performance-report',
    name: '성과 보고',
    kind: '성과 보고',
    label: '성과 보고',
    description:
      '목표와 주요 성과를 지표와 근거로 정리하고 다음 계획을 세워요.',
    author: 'Papers',
    color: '#1F8A45',
    background: '#E8F7EC',
    previewSections: ['목표', '주요 성과', '지표와 근거', '다음 계획'],
    uses: 9,
    aliases: [],
  },
  {
    id: 'improvement-report',
    name: '개선 보고',
    kind: '개선 보고',
    label: '개선 보고',
    description: '문제 상황과 원인을 살펴보고 개선안과 검증 결과를 정리해요.',
    author: 'Papers',
    color: '#D63A3F',
    background: '#FDECEC',
    previewSections: ['문제 상황', '원인 분석', '개선안', '검증 결과'],
    uses: 14,
    aliases: [],
  },
  {
    id: 'user-reactions',
    usable: false,
    name: '유저 반응 보고서',
    kind: '유저 반응 모니터링',
    label: '유저 반응 모니터링',
    description:
      'Steam 리뷰의 추천 비율과 속성별 감성, 급상승 이슈를 매주 모아 드려요.',
    author: 'Papers',
    color: '#7A1F2E',
    background: '#F6E7EA',
    previewSections: [
      '이번 주 반응',
      '8주 추이',
      '속성별 감성',
      '대표 리뷰',
      '급상승 이슈',
    ],
    uses: 52,
    aliases: ['유저 반응 모니터링'],
  },
  {
    id: 'live-meeting',
    name: '라이브 회의록',
    kind: '회의록',
    label: '회의록',
    description: '회의 안건과 논의, 결정 사항을 기록하고 후속 작업을 나눠요.',
    author: '김도윤',
    color: '#2B6CB0',
    background: '#EAF3FB',
    previewSections: [
      '회의 정보',
      '안건',
      '논의 내용',
      '결정 사항',
      '후속 작업',
    ],
    uses: 21,
    aliases: ['회의록'],
  },
  {
    id: 'patch-retrospective',
    name: '패치 회고',
    kind: '회고',
    label: '회고',
    description:
      '패치에서 잘된 점과 아쉬운 점을 돌아보고 다음 실행 항목을 정해요.',
    author: '정하린',
    color: '#9A6700',
    background: '#FEF6E4',
    previewSections: ['잘된 점', '아쉬운 점', '배운 점', '다음 실행 항목'],
    uses: 6,
    aliases: ['회고'],
  },
  {
    id: 'bug-report',
    name: '버그 리포트 정리',
    kind: '장애 대응 보고',
    label: '개선 보고',
    description: '버그의 영향 범위, 재현 과정과 대응 결과를 한곳에 정리해요.',
    author: '안지호',
    color: '#D63A3F',
    background: '#FDECEC',
    previewSections: ['장애 요약', '영향 범위', '원인', '대응', '재발 방지'],
    uses: 11,
    aliases: ['장애 대응 보고'],
  },
  {
    id: 'personal-weekly',
    name: '내 주간 업무 정리',
    kind: '주간 보고',
    label: '주간 보고',
    description: '이번 주 개인 업무와 협업 요청, 다음 주 할 일을 정리해요.',
    author: '이승열',
    color: '#6E44E0',
    background: '#F1ECFE',
    previewSections: [
      '이번 주 요약',
      '진행한 일',
      '이슈와 지원 요청',
      '다음 주 계획',
    ],
    uses: 7,
    aliases: ['업데이트 일정'],
  },
  ...industryTemplates.map((item) => ({
    id: item.id,
    name: item.name,
    kind: item.category,
    label: item.category,
    description: item.description,
    author: 'Papers',
    color: (categoryColors[item.category] ?? categoryColors['공통 업무'])[0],
    background: (categoryColors[item.category] ??
      categoryColors['공통 업무'])[1],
    previewSections: item.previewSections,
    uses: 0,
    aliases: [] as string[],
    usable: true,
  })),
];

export const templateCatalog = educationTemplates;

export function findTemplate(value: string) {
  return [...templateCatalog, ...legacyTemplateCatalog].find(
    (item) =>
      item.id === value || item.name === value || item.aliases.includes(value),
  );
}

export function templateId(value: string) {
  return findTemplate(value)?.id ?? value;
}

export function templateSearchText(value: string) {
  const item = findTemplate(value);
  return item
    ? [
        item.id,
        item.name,
        item.kind,
        item.label,
        item.description,
        ...item.aliases,
      ].join(' ')
    : value;
}
