'use client';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { AppFrame } from '@/features/home/components/AppFrame';

import { useCalendar } from '../hooks/useCalendar';
import { CalendarMonth } from './CalendarMonth';
import { CalendarDayDetails } from './CalendarDayDetails';
import { CalendarEventDialog } from './CalendarEventDialog';
export function CalendarPage(props: Parameters<typeof useCalendar>[0]) {
  const model = useCalendar(props);
  const { sample, spaces } = model;
  return (
    <AppFrame
      sample={sample}
      spaces={spaces}
      base={spaces.length ? `/spaces/${spaces[0].id}` : '/'}
      home
    >
      <div className={homeClassNames('calendarPage')}>
        <CalendarMonth {...model} />
        <CalendarDayDetails {...model} />
      </div>
      <CalendarEventDialog {...model} />
    </AppFrame>
  );
}
