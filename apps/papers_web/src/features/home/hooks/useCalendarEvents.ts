'use client';

import { useServerCalendar } from './useServerCalendar';
import { useProduct } from '@/providers/ProductProvider';
import { useStored } from '@/features/workspace/hooks/useStored';
import { calendarSeed } from '../__fixtures__/calendarSeed';
import { calendarEvents, type CalendarEvent } from '../utils/calendarData';

/** Shared event source for the dashboard calendar and full calendar page. */
export function useCalendarEvents(
  sample: boolean,
  month = new Date(),
  skipServer = false,
) {
  const server = useServerCalendar(month, sample || skipServer);
  const product = useProduct();
  const [localEvents, save] = useStored<CalendarEvent[]>(
    sample ? 'calendar-preview' : 'calendar',
    sample ? calendarSeed : [],
  );
  return {
    product,
    loading: server.loading,
    loadError: server.loadError,
    retry: server.retry,
    events: server.remote
      ? server.events
      : product
        ? calendarEvents(product.events, product.spaces)
        : localEvents,
    save,
  };
}
