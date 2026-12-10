export type LocalCalendar = {
  id: string;
  name: string;
  color: string;
  shared: boolean;
};
export const initialCalendars: LocalCalendar[] = [
  { id: 'personal', name: '내 일정', color: '#7a1f2e', shared: false },
  { id: 'team', name: '팀 공유 일정', color: '#419d8b', shared: true },
];
