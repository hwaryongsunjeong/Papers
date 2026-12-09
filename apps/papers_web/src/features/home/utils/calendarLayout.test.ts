import { describe, it, expect } from 'vitest';
import { dateKey, type CalendarEvent } from './calendarData';
import {
  monthGrid,
  occursOn,
  weekSegments,
  repeatEvents,
  conflictingEvents,
  nextAvailable,
  validateCalendarEvent,
  timeSegments,
} from './calendarLayout';
const event: CalendarEvent = {
  id: 'a',
  date: '2026-12-09',
  time: '09:00',
  title: '학습 운영 회의',
  kind: 'team',
  space: '서비스팀',
  durationMs: 3600000,
};
describe('그룹웨어 캘린더 날짜와 배치', () => {
  it('월요일부터 시작하며 월말까지 빠짐없이 보여준다', () => {
    const days = monthGrid(new Date(2026, 10, 1));
    expect(days[0].getDay()).toBe(1);
    expect(days.length % 7).toBe(0);
    expect(days.map(dateKey)).toContain('2026-11-30');
    expect(new Set(days.map(dateKey)).size).toBe(days.length);
  });
  it('자정 종료를 다음 날 일정으로 잘못 표시하지 않는다', () => {
    const e = { ...event, time: '23:00', durationMs: 3600000 };
    expect(occursOn(e, '2026-12-09')).toBe(true);
    expect(occursOn(e, '2026-12-10')).toBe(false);
  });
  it('주 경계를 넘는 여러 날 일정을 자르고 같은 칸의 겹침을 분리한다', () => {
    const days = monthGrid(new Date(2026, 11, 1)).slice(7, 14);
    const e = {
      ...event,
      date: '2026-12-06',
      time: '00:00',
      durationMs: 5 * 86400000,
    };
    const segments = weekSegments([e, { ...event, id: 'b' }], days);
    expect(segments[0]).toMatchObject({ start: 0, end: 3, lane: 0 });
    expect(segments[1].lane).toBe(1);
  });
  it('31일 월간 반복은 각 달의 마지막 날을 사용하고 원래 일자를 유지한다', () => {
    expect(
      repeatEvents({ ...event, date: '2027-01-31', repeat: 'monthly' }, 3).map(
        (e) => e.date,
      ),
    ).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });
  it('끝과 시작이 맞닿은 예약은 충돌하지 않고 다른 설비는 예약할 수 있다', () => {
    const booked = { ...event, resource: '회의실 A' };
    expect(conflictingEvents({ ...booked, id: 'b' }, [booked])).toHaveLength(1);
    expect(
      conflictingEvents({ ...booked, id: 'b', time: '10:00' }, [booked]),
    ).toHaveLength(0);
    expect(
      conflictingEvents({ ...booked, id: 'b', resource: '회의실 B' }, [booked]),
    ).toHaveLength(0);
    expect(nextAvailable({ ...booked, id: 'b' }, [booked])?.time).toBe('10:00');
  });
  it('잘못된 날짜, 역전된 종료, 비정상 반복 횟수를 저장하지 않는다', () => {
    expect(validateCalendarEvent({ ...event, date: '2026-02-31' })).not.toBe(
      '',
    );
    expect(validateCalendarEvent({ ...event, durationMs: -1 })).not.toBe('');
    expect(
      validateCalendarEvent({ ...event, repeat: 'weekly', repeatCount: NaN }),
    ).not.toBe('');
    expect(validateCalendarEvent(event)).toBe('');
  });
  it('연쇄 겹침에서도 같은 그룹의 열 너비와 배치가 일관된다', () => {
    const list = [
      { ...event, durationMs: 2 * 3600000 },
      { ...event, id: 'b', time: '10:00', durationMs: 2 * 3600000 },
      { ...event, id: 'c', time: '11:00', durationMs: 2 * 3600000 },
    ];
    const result = timeSegments(list, new Date(2026, 11, 9));
    expect(result.map((r) => r.columns)).toEqual([2, 2, 2]);
    expect(result.map((r) => r.lane)).toEqual([0, 1, 0]);
  });
});
