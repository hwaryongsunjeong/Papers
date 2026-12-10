import { describe, expect, it } from 'vitest';
import {
  editTitle,
  filterPeople,
  inviteResultNotice,
  isExpired,
  mergeEmails,
  rosterPath,
} from './roster';
import {
  inviteEmailsSchema,
  personSchema,
  readMemberForm,
} from '@/features/company/schemas/roster';
import { memberRequest } from '@/features/company/api/roster';

const person = personSchema.parse({
  id: 'u1',
  name: '김가나',
  email: 'kim@example.com',
  role: 'leader',
  employeeEnabled: 0,
  employeeRole: null,
  isAdministrator: 1,
  version: 3,
  status: 'active',
  teamId: null,
  spaceIds: ['s1'],
});

describe('회사 관리 목록 유틸', () => {
  it('서버의 0·1 불리언을 true·false로 바꾼다', () => {
    expect(person.employeeEnabled).toBe(false);
    expect(person.isAdministrator).toBe(true);
  });
  it('Z 없는 UTC 만료 시각을 비교한다', () => {
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(isExpired('2025-12-31 23:59:59.000', now)).toBe(true);
    expect(isExpired('2026-01-01 00:00:01.000', now)).toBe(false);
  });
  it('이메일을 나누고 소문자로 맞춰 중복을 없앤다', () => {
    expect(mergeEmails(['a@x.io'], 'A@x.io; b@x.io,\nc@x.io')).toEqual([
      'a@x.io',
      'b@x.io',
      'c@x.io',
    ]);
  });
  it('검색어·역할·스페이스로 거른다', () => {
    const filter = { search: 'KIM', role: 'leader', space: 's1' };
    expect(filterPeople([person], filter)).toHaveLength(1);
    expect(filterPeople([person], { ...filter, space: 's2' })).toHaveLength(0);
  });
  it('모드별 경로와 대화상자 제목', () => {
    expect(rosterPath('c', 'administrators')).toBe(
      '/companies/c/administrators',
    );
    expect(rosterPath('c', 'employees')).toBe(
      '/companies/c/employee-management',
    );
    expect(editTitle('employees', 'role')).toBe('역할 변경');
    expect(editTitle('administrators', 'access')).toBe('사원 권한 설정');
  });
  it('초대 결과 안내는 건너뛴 인원을 센다', () => {
    expect(inviteResultNotice([{ status: 'queued' }])).toContain('준비');
    expect(
      inviteResultNotice([{ status: 'queued' }, { status: 'pending' }]),
    ).toContain('1명');
  });
});

describe('초대 이메일 검사', () => {
  it('비었거나 형식이 틀리면 확인 안내, 50명 초과면 인원 안내가 먼저다', () => {
    const first = (emails: string[]) =>
      inviteEmailsSchema.safeParse(emails).error?.issues[0].message;
    expect(first([])).toBe('이메일 주소를 확인해 주세요.');
    expect(first(['bad'])).toBe('이메일 주소를 확인해 주세요.');
    expect(first([...Array(51)].map((_, i) => 'bad' + i))).toBe(
      '한 번에 50명까지 초대할 수 있어요.',
    );
    expect(first(['a@b.co'])).toBeUndefined();
  });
});

describe('구성원 편집 요청', () => {
  const form = (entries: [string, string][]) => {
    const data = new FormData();
    for (const [k, v] of entries) data.append(k, v);
    return readMemberForm(data);
  };
  it('사원 권한을 켜면 역할·새 팀·스페이스를 함께 보낸다', () => {
    expect(
      memberRequest({
        companyId: 'c',
        mode: 'administrators',
        action: 'access',
        person,
        form: form([
          ['role', 'member'],
          ['teamName', '새 팀'],
          ['spaces', 's1'],
          ['spaces', 's2'],
        ]),
        teamChoice: 'new',
        requestId: null,
      }),
    ).toEqual({
      url: '/companies/c/administrators/u1/employee-access',
      method: 'PATCH',
      body: {
        enabled: true,
        role: 'member',
        teamName: '새 팀',
        spaceIds: ['s1', 's2'],
        version: 3,
      },
    });
  });
  it('사원 권한이 켜진 사람의 토글은 끄기만 보낸다', () => {
    expect(
      memberRequest({
        companyId: 'c',
        mode: 'administrators',
        action: 'access',
        person: { ...person, employeeEnabled: true },
        form: form([]),
        teamChoice: '',
        requestId: null,
      }).body,
    ).toEqual({ enabled: false, version: 3 });
  });
  it('스페이스 이동은 미배정이면 null에서 옮긴다', () => {
    expect(
      memberRequest({
        companyId: 'c',
        mode: 'employees',
        action: 'move',
        person,
        form: form([
          ['from', ''],
          ['to', 's2'],
        ]),
        teamChoice: '',
        requestId: 'r1',
      }),
    ).toEqual({
      url: '/companies/c/employees/u1/space-transfers',
      method: 'POST',
      body: { fromSpaceId: null, toSpaceId: 's2', version: 3, requestId: 'r1' },
    });
  });
});
