import { describe, expect, it } from 'vitest';
import { passwordErrors, passwordRuleText } from './passwordRule';

const ok = { current: 'Temp#2026x', next: 'Paper#2026', confirm: 'Paper#2026' };

describe('passwordErrors', () => {
  it('규칙을 모두 만족하면 오류가 없다', () => {
    expect(passwordErrors(ok)).toEqual({});
  });
  it('안내 문구는 기획서 문구와 같다', () => {
    expect(passwordRuleText).toBe(
      '비밀번호는 8자 이상이며 영문·숫자·특수문자를 모두 포함해야 해요.',
    );
  });
  it('현재 비밀번호가 비면 입력을 요청한다', () => {
    expect(passwordErrors({ ...ok, current: '' }).current).toBeTruthy();
  });
  it('8자 미만이면 규칙 문구를 보인다', () => {
    expect(passwordErrors({ ...ok, next: 'Ab#1', confirm: 'Ab#1' }).next).toBe(
      passwordRuleText,
    );
  });
  it('영문·숫자·특수문자 중 하나라도 없으면 규칙 문구를 보인다', () => {
    for (const next of ['Papers2026', 'Papers#Papers', '2026#2026#'])
      expect(passwordErrors({ ...ok, next, confirm: next }).next).toBe(
        passwordRuleText,
      );
  });
  it('임시 비밀번호와 같으면 거부한다', () => {
    const errors = passwordErrors({
      current: 'Paper#2026',
      next: 'Paper#2026',
      confirm: 'Paper#2026',
    });
    expect(errors.next).toBeTruthy();
    expect(errors.next).not.toBe(passwordRuleText);
  });
  it('확인 값이 다르면 확인 칸에 오류를 보인다', () => {
    const errors = passwordErrors({ ...ok, confirm: 'Paper#2027' });
    expect(errors.next).toBeUndefined();
    expect(errors.confirm).toBeTruthy();
  });
});
