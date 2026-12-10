import type { Person, RosterMode } from '@/features/company/schemas/roster';

export const inviteStatusLabels: Record<string, string> = {
  queued: '발송 준비',
  sending: '발송 중',
  sent: '수락 대기',
  local: '개발 메일함',
  retry: '다시 발송 중',
  failed: '발송 실패',
};

/** 서버 날짜는 Z 없는 UTC 문자열로 온다. */
export function parseUtc(value: string) {
  return new Date(value.endsWith('Z') ? value : value + 'Z');
}

export function isExpired(expiresAt: string, now = Date.now()) {
  return parseUtc(expiresAt).getTime() <= now;
}

/** 쉼표·줄바꿈·세미콜론으로 나누고 소문자로 맞춘다. 빈 값은 버린다. */
export function splitEmails(value: string) {
  return value
    .split(/[,\n;]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/** 기존 목록 뒤에 새 이메일을 붙이고 중복을 없앤다. */
export function mergeEmails(current: string[], value: string) {
  return [...new Set([...current, ...splitEmails(value)])];
}

export function rosterPath(companyId: string, mode: RosterMode) {
  return (
    '/companies/' +
    companyId +
    (mode === 'administrators' ? '/administrators' : '/employee-management')
  );
}

export type RosterFilter = { search: string; role: string; space: string };

export function filterPeople(people: Person[], filter: RosterFilter) {
  const search = filter.search.toLowerCase();
  return people.filter(
    (p) =>
      (p.name + ' ' + p.email).toLowerCase().includes(search) &&
      (filter.role === 'all' || p.role === filter.role) &&
      (filter.space === 'all' || p.spaceIds?.includes(filter.space)),
  );
}

export type EditAction = 'access' | 'role' | 'move' | 'status';

export function editTitle(mode: RosterMode, action: EditAction | undefined) {
  if (action === 'status')
    return mode === 'administrators' ? '관리자 상태 변경' : '사원 상태 변경';
  if (action === 'move') return '스페이스 이동';
  return mode === 'administrators' ? '사원 권한 설정' : '역할 변경';
}

export function inviteResultNotice(results?: { status: string }[]) {
  const skipped = results?.filter((r) => r.status !== 'queued').length ?? 0;
  return skipped
    ? `초대를 처리했어요. ${skipped}명은 이미 관리자이거나 초대 대기 중이에요.`
    : '초대장을 준비했어요. 아래에서 발송 상태를 확인해 주세요.';
}
