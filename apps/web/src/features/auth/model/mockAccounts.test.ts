import { describe, expect, it } from 'vitest';
import { loginFailedText, mockLogin } from './mockAccounts';

describe('mockLogin', () => {
  it('실패 문구는 기획서 문구와 같다', () => {
    expect(loginFailedText).toBe('아이디 또는 비밀번호가 맞지 않아요.');
  });
  it('목 계정은 역할·부서 신원으로 로그인된다', () => {
    expect(mockLogin('ceo')).toEqual({
      ok: true,
      identity: { role: 'CEO', department: null },
      mustChangePassword: false,
    });
    expect(mockLogin('lab-lead')).toMatchObject({
      ok: true,
      identity: { role: 'LEAD', department: 'lab' },
    });
    expect(mockLogin('service-staff')).toMatchObject({
      ok: true,
      identity: { role: 'STAFF', department: 'service' },
    });
  });
  it('임시 비밀번호 계정은 비밀번호 변경이 필요하다', () => {
    expect(mockLogin('new-staff')).toMatchObject({
      ok: true,
      mustChangePassword: true,
    });
  });
  it('앞뒤 공백과 대소문자는 무시하고, 모르는 아이디는 실패한다', () => {
    expect(mockLogin('  CEO ')).toMatchObject({ ok: true });
    expect(mockLogin('nobody')).toEqual({ ok: false });
    expect(mockLogin('')).toEqual({ ok: false });
  });
});
