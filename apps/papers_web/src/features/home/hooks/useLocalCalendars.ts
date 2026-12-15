'use client';
import { useStored } from '@/features/workspace/hooks/useStored';
import { initialCalendars, type LocalCalendar } from '../utils/localCalendars';

// 이전 키(v8-local-calendars)는 캘린더마다 공유 여부를 바꿀 수 있던 모양이라 읽지 않는다.
export function useLocalCalendars() {
  return useStored<LocalCalendar[]>('v9-local-calendars', initialCalendars);
}
