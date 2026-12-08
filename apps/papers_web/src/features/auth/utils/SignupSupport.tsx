'use client';

export const fields = [
  ['name', '이름', '이름을 입력하세요', 'text', 'name'],
  ['email', '이메일', 'name@company.com', 'email', 'email'],
  ['password', '비밀번호', '비밀번호를 입력하세요', 'password', 'new-password'],
  [
    'confirm',
    '비밀번호 확인',
    '비밀번호를 한 번 더 입력하세요',
    'password',
    'new-password',
  ],
] as const;
export const terms = ['[필수] 서비스 이용약관', '[필수] 개인정보 수집·이용'];
export const subscribe = () => () => {};
