// 기획서 v7 5장: 역할·부서에 맞지 않는 주소는 홈으로 보낸다.
// 화면 가드일 뿐이며 실제 권한은 API에서 항상 검사한다.
import type { PreviewIdentity } from './identity';

const under = (path: string, base: string) =>
  path === base || path.startsWith(base + '/');

export function canAccess(identity: PreviewIdentity, path: string): boolean {
  const { role, department } = identity;
  if (under(path, '/admin')) return role === 'CEO';
  if (under(path, '/dashboard/learning'))
    return role !== 'CEO' && department === 'service';
  if (under(path, '/ai-lab')) return role !== 'CEO' && department === 'lab';
  const board = /^\/departments\/([^/]+)(?:\/|$)/.exec(path);
  if (board) return role === 'CEO' || board[1] === department;
  return true;
}

/** 임시 비밀번호 상태에서도 열 수 있는 경로 */
export function passwordGuardExempt(path: string) {
  return path === '/login' || path === '/change-password';
}
