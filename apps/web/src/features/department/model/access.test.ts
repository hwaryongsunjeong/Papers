import { describe, expect, it } from 'vitest';
import { canAccess, passwordGuardExempt } from './access';
import type { PreviewIdentity } from './identity';

const ceo: PreviewIdentity = { role: 'CEO', department: null };
const serviceStaff: PreviewIdentity = { role: 'STAFF', department: 'service' };
const labLead: PreviewIdentity = { role: 'LEAD', department: 'lab' };

describe('canAccess', () => {
  it('학습 로그는 서비스팀 직원·팀장만 연다', () => {
    expect(canAccess(serviceStaff, '/dashboard/learning')).toBe(true);
    expect(canAccess(labLead, '/dashboard/learning')).toBe(false);
    expect(canAccess(ceo, '/dashboard/learning')).toBe(false);
  });
  it('AI LAB과 보고서 대시보드는 LAB팀 직원·팀장만 연다', () => {
    expect(canAccess(labLead, '/ai-lab')).toBe(true);
    expect(canAccess(labLead, '/ai-lab/report')).toBe(true);
    expect(canAccess(serviceStaff, '/ai-lab')).toBe(false);
    expect(canAccess(ceo, '/ai-lab')).toBe(false);
  });
  it('직원 관리는 대표만 연다', () => {
    expect(canAccess(ceo, '/admin/users')).toBe(true);
    expect(canAccess(ceo, '/admin/users/u1/reset-result')).toBe(true);
    expect(canAccess(labLead, '/admin/users')).toBe(false);
  });
  it('부서 칸반은 대표는 모두, 직원·팀장은 자기 부서만 연다', () => {
    expect(canAccess(ceo, '/departments/service/board')).toBe(true);
    expect(canAccess(ceo, '/departments/lab/board')).toBe(true);
    expect(canAccess(serviceStaff, '/departments/service/board')).toBe(true);
    expect(canAccess(serviceStaff, '/departments/lab/board')).toBe(false);
  });
  it('그 밖의 경로는 막지 않는다', () => {
    for (const path of ['/', '/calendar', '/search', '/me'])
      expect(canAccess(serviceStaff, path)).toBe(true);
    expect(canAccess(labLead, '/ai-labs')).toBe(true);
  });
});

describe('passwordGuardExempt', () => {
  it('로그인과 비밀번호 변경만 예외다', () => {
    expect(passwordGuardExempt('/login')).toBe(true);
    expect(passwordGuardExempt('/change-password')).toBe(true);
    expect(passwordGuardExempt('/')).toBe(false);
    expect(passwordGuardExempt('/ai-lab')).toBe(false);
  });
});
