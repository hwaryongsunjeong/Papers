'use client';

import { useProduct } from '@/features/workspace/model/ProductProvider';
import { useStored } from '@/features/workspace/model/useStored';
import { calendarSeed } from '../__fixtures__/calendarSeed';
import { calendarEvents, type CalendarEvent } from '../utils/calendarData';

/** Shared event source for the dashboard calendar and full calendar page. */
export function useCalendarEvents(sample: boolean) {
  const product = useProduct();
  const [localEvents, save] = useStored<CalendarEvent[]>(
    sample ? 'calendar-preview' : 'calendar',
    sample ? calendarSeed : [],
  );
  return {
    product,
    events: product ? calendarEvents(product.events, product.spaces) : localEvents,
    save,
  };
}
