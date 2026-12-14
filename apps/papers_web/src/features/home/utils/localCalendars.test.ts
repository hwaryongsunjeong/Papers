import { expect, it } from 'vitest';
import { calendarSeed } from '../__fixtures__/calendarSeed';
import { eventKinds } from './calendarData';
import { eventScope, initialCalendars } from './localCalendars';

it('기본 캘린더는 팀 일정(팀 공유)과 개인 일정(나만 보기) 둘이다', () => {
  expect(initialCalendars.map((c) => [c.name, c.scope])).toEqual([
    ['팀 일정', 'team'],
    ['개인 일정', 'personal'],
  ]);
});

it('일정의 공개 범위는 캘린더가 정한다', () => {
  expect(eventScope('team', initialCalendars)).toBe('team');
  expect(eventScope('personal', initialCalendars)).toBe('personal');
});

it('캘린더가 없거나 지워진 일정은 공유하지 않는다', () => {
  expect(eventScope(undefined, initialCalendars)).toBe('personal');
  expect(eventScope('removed', initialCalendars)).toBe('personal');
});

it('일정 유형 이름은 캘린더 이름과 겹치지 않는다', () => {
  const calendarNames = initialCalendars.map((c) => c.name);
  for (const kind of Object.values(eventKinds))
    expect(calendarNames).not.toContain(kind.name);
});

it('미리보기 일정은 모두 기본 캘린더 중 하나에 속한다', () => {
  const ids = initialCalendars.map((c) => c.id);
  for (const event of calendarSeed) expect(ids).toContain(event.calendarId);
  expect(calendarSeed.some((e) => e.calendarId === 'personal')).toBe(true);
});
