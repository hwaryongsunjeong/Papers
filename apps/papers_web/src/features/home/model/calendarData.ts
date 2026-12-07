export type CalendarEvent = {
  id: string;
  date: string;
  time: string;
  title: string;
  kind: 'report' | 'review' | 'team';
  space: string;
  spaceId?: string;
  version?: number;
  authorId?: string;
  documentId?: string | null;
  durationMs?: number;
};
export const eventKinds = {
  report: { name: '주간 보고', color: '#7a1f2e', background: '#f6e7ea' },
  review: { name: '검토 마감', color: '#557bff', background: '#e9eeff' },
  team: { name: '팀 일정', color: '#c38b26', background: '#fcf2dc' },
};
export const calendarSeed: CalendarEvent[] = [
  {
    id: 'review2',
    date: '2026-12-02',
    time: '10:00',
    title: '블록 이벤트 개선안 검토',
    kind: 'review',
    space: '블록퍼즐 모바일',
  },
  ...[4, 11, 18, 25].map((day) => ({
    id: 'report' + day,
    date: `2026-12-${String(day).padStart(2, '0')}`,
    time: '18:00',
    title: '유저 반응 보고서 도착',
    kind: 'report' as const,
    space: '테트리스RPG',
  })),
  {
    id: 'review10',
    date: '2026-12-10',
    time: '10:00',
    title: '겨울 업데이트 보고 검토',
    kind: 'review',
    space: '테트리스RPG',
  },
  {
    id: 'team10',
    date: '2026-12-10',
    time: '14:00',
    title: '스프린트 회의',
    kind: 'team',
    space: '블록퍼즐 모바일',
  },
  {
    id: 'team17',
    date: '2026-12-17',
    time: '14:00',
    title: '밸런스 워크숍',
    kind: 'team',
    space: '테트리스RPG',
  },
  {
    id: 'review24',
    date: '2026-12-24',
    time: '10:00',
    title: '성과 보고 확정',
    kind: 'review',
    space: '테트리스RPG',
  },
  {
    id: 'team24',
    date: '2026-12-24',
    time: '15:00',
    title: '연말 회고',
    kind: 'team',
    space: '전체',
  },
  ...['연간 결산', '일간 보고 검토', '다음 분기 계획'].map((title, i) => ({
    id: 'end' + i,
    date: '2026-12-30',
    time: `${10 + i}:00`,
    title,
    kind: (i === 1 ? 'review' : 'team') as 'review' | 'team',
    space: '전체',
  })),
];
export const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function monthDays(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  first.setDate(1 - first.getDay());
  return Array.from(
    { length: 42 },
    (_, i) =>
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i),
  );
}

export function calendarEvents(
  events: import('@/features/workspace/model/ProductProvider').ServerEvent[],
  spaces: { id: string; name: string }[],
): CalendarEvent[] {
  return events.map((e) => {
    const start = new Date(e.startsAt);
    return {
      ...e,
      date: dateKey(start),
      time: `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`,
      space: spaces.find((s) => s.id === e.spaceId)?.name ?? '',
      durationMs: new Date(e.endsAt).getTime() - start.getTime(),
    };
  });
}
