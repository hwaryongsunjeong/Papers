import { expect, it } from 'vitest';
import { canManageCompany, canWorkInSpace } from './permissions';

it('관리 권한과 배정된 업무 역할을 독립 판정한다', () => {
  for (const role of ['leader', 'member']) {
    const admin = { role, isAdministrator: true, employeeEnabled: true };
    expect(canManageCompany(admin)).toBe(true);
    expect(canWorkInSpace(admin)).toBe(true);
    expect(canManageCompany({ ...admin, employeeEnabled: false })).toBe(true);
    expect(canWorkInSpace({ ...admin, employeeEnabled: false })).toBe(false);
    expect(canManageCompany({ role })).toBe(false);
  }
  expect(canManageCompany({ role: 'admin' })).toBe(true);
  expect(canWorkInSpace({ role: 'admin', employeeEnabled: true })).toBe(false);
  expect(canWorkInSpace({ role: 'member', employeeEnabled: 0 })).toBe(false);
  expect(canManageCompany(undefined)).toBe(false);
  expect(canWorkInSpace(undefined)).toBe(false);
});
