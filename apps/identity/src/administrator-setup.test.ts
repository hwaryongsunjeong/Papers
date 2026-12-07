import { expect, it } from 'vitest';
import { canDesignateInitialAdministrator } from './administrator-setup.js';
it('최초 지정은 등록된 창립 임원에게만 허용하고 수락 이후에는 종료한다', () => {
  const company = {
    founder_user_id: 'founder',
    administrator_initialized_at: null,
  };
  expect(
    canDesignateInitialAdministrator(company, {
      id: 'founder',
      role: 'executive',
    }),
  ).toBe(true);
  for (const member of [
    { id: 'other', role: 'executive' },
    { id: 'founder', role: 'member' },
    { id: 'founder', role: 'leader' },
    { id: 'founder', role: 'admin' },
  ])
    expect(canDesignateInitialAdministrator(company, member)).toBe(false);
  expect(
    canDesignateInitialAdministrator(
      { ...company, administrator_initialized_at: new Date() },
      { id: 'founder', role: 'executive' },
    ),
  ).toBe(false);
  expect(
    canDesignateInitialAdministrator(
      { ...company, founder_user_id: null },
      { id: 'founder', role: 'executive' },
    ),
  ).toBe(false);
});
