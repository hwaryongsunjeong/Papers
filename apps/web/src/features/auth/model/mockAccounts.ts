// DEFAULT: 화면 단계의 목 로그인. 서버 연동 작업에서 Identity API로 바꾸고 이 파일을 지운다.
// 비밀번호는 검사하지 않는다 (코드에 비밀번호를 두지 않는다).
import type { PreviewIdentity } from '@/features/department/model/identity';

export const loginFailedText = '아이디 또는 비밀번호가 맞지 않아요.';

type MockAccount = { identity: PreviewIdentity; mustChangePassword: boolean };
const accounts: Record<string, MockAccount> = {
  ceo: {
    identity: { role: 'CEO', department: null },
    mustChangePassword: false,
  },
  'service-lead': {
    identity: { role: 'LEAD', department: 'service' },
    mustChangePassword: false,
  },
  'service-staff': {
    identity: { role: 'STAFF', department: 'service' },
    mustChangePassword: false,
  },
  'lab-lead': {
    identity: { role: 'LEAD', department: 'lab' },
    mustChangePassword: false,
  },
  'lab-staff': {
    identity: { role: 'STAFF', department: 'lab' },
    mustChangePassword: false,
  },
  // 계정 생성 직후처럼 임시 비밀번호 상태인 직원
  'new-staff': {
    identity: { role: 'STAFF', department: 'service' },
    mustChangePassword: true,
  },
};
export const mockLoginIds = Object.keys(accounts);

export type MockLoginResult = ({ ok: true } & MockAccount) | { ok: false };

export function mockLogin(loginId: string): MockLoginResult {
  const account = accounts[loginId.trim().toLowerCase()];
  return account ? { ok: true, ...account } : { ok: false };
}
