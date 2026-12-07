// 기획서 v7 5장 비밀번호 규칙 (v5.2.0 계승, 기본값).
export const passwordRuleText =
  '비밀번호는 8자 이상이며 영문·숫자·특수문자를 모두 포함해야 해요.';

export type PasswordInput = { current: string; next: string; confirm: string };
export type PasswordErrors = Partial<Record<keyof PasswordInput, string>>;

export function passwordErrors({
  current,
  next,
  confirm,
}: PasswordInput): PasswordErrors {
  const errors: PasswordErrors = {};
  if (!current) errors.current = '현재 비밀번호를 입력해 주세요.';
  if (
    next.length < 8 ||
    !/[A-Za-z]/.test(next) ||
    !/[0-9]/.test(next) ||
    !/[^A-Za-z0-9]/.test(next)
  )
    errors.next = passwordRuleText;
  else if (next === current)
    errors.next = '임시 비밀번호와 다른 비밀번호를 입력해 주세요.';
  if (!errors.next && confirm !== next)
    errors.confirm = '새 비밀번호가 서로 맞지 않아요.';
  return errors;
}
