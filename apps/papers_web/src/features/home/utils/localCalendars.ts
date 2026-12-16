// 팀 캘린더의 일정은 팀원 모두가 보고, 개인 캘린더의 일정은 만든 사람만 본다.
// 공개 범위는 캘린더가 정하며 일정마다 따로 고르지 않는다.
export type CalendarScope = 'team' | 'personal';
export type LocalCalendar = {
  id: string;
  name: string;
  color: string;
  scope: CalendarScope;
  builtIn?: boolean;
  ownerId?: string;
  editable?: boolean;
};
export const initialCalendars: LocalCalendar[] = [
  { id: 'team', name: '팀 일정', color: '#419d8b', scope: 'team' },
  { id: 'personal', name: '개인 일정', color: '#7a1f2e', scope: 'personal' },
];
export const builtInCalendarIds = initialCalendars.map((c) => c.id);
export const scopeText = {
  team: { name: '팀 공유', hint: '팀원 모두 볼 수 있어요.' },
  personal: { name: '나만 보기', hint: '나만 볼 수 있어요.' },
} as const;

/** 캘린더가 없거나 지워진 일정은 공유하지 않는다. */
export function eventScope(
  calendarId: string | undefined,
  calendars: LocalCalendar[],
): CalendarScope {
  return calendars.find((c) => c.id === calendarId)?.scope ?? 'personal';
}
