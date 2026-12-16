import { describe, expect, it } from 'vitest';
import {
  departmentName,
  navItems,
  normalizeIdentity,
  roleName,
} from '@/features/department/utils/identity';

const labels = (identity: Parameters<typeof navItems>[0]) =>
  navItems(identity).map((item) => item.label);
const hrefs = (identity: Parameters<typeof navItems>[0]) =>
  navItems(identity).map((item) => item.href);

describe('부서·역할 이름', () => {
  it('기획서의 이름 규칙을 쓴다', () => {
    expect(departmentName).toEqual({ service: '서비스팀', lab: 'LAB팀' });
    expect(roleName).toEqual({ ADMIN: '관리자', LEAD: '팀장', STAFF: '직원' });
  });
});

describe('normalizeIdentity', () => {
  it('대표는 부서가 없다', () => {
    expect(normalizeIdentity({ role: 'ADMIN', department: 'lab' })).toEqual({
      role: 'ADMIN',
      department: null,
    });
  });
  it('직원·팀장은 부서가 반드시 있고 기본은 서비스팀이다', () => {
    expect(normalizeIdentity({ role: 'STAFF', department: null })).toEqual({
      role: 'STAFF',
      department: 'service',
    });
    expect(normalizeIdentity({ role: 'LEAD', department: 'lab' })).toEqual({
      role: 'LEAD',
      department: 'lab',
    });
  });
  it('알 수 없는 값은 서비스팀 직원으로 되돌린다', () => {
    for (const bad of [null, undefined, 3, 'x', { role: 'CEO' }]) {
      expect(normalizeIdentity(bad)).toEqual({
        role: 'STAFF',
        department: 'service',
      });
    }
  });
});

describe('navItems', () => {
  it('서비스팀 직원은 로그(학생 로그·강좌 로그)를 보고 AI LAB은 보지 않는다', () => {
    const identity = normalizeIdentity({
      role: 'STAFF',
      department: 'service',
    });
    expect(labels(identity)).toContain('로그');
    expect(labels(identity)).not.toContain('AI LAB');
    expect(hrefs(identity)).toContain('/departments/service/board');
    const logs = navItems(identity).find((item) => item.label === '로그');
    expect(logs?.children).toEqual([
      {
        label: '학생 로그',
        href: '/departments/service/learning-logs/students',
      },
      {
        label: '강좌 로그',
        href: '/departments/service/learning-logs/courses',
      },
    ]);
  });
  it('LAB팀 팀장은 AI LAB을 보고 로그는 보지 않는다', () => {
    const identity = normalizeIdentity({ role: 'LEAD', department: 'lab' });
    expect(labels(identity)).toContain('AI LAB');
    expect(labels(identity)).not.toContain('로그');
    expect(hrefs(identity)).toContain('/departments/lab/board');
    expect(hrefs(identity)).toContain('/ai-lab');
  });
  it('대표는 보고함·직원 관리·검색을 보고 대시보드·AI LAB은 쓰지 않는다', () => {
    const identity = normalizeIdentity({ role: 'ADMIN', department: null });
    expect(hrefs(identity)).toEqual([
      '/',
      '/reports',
      '/admin/users',
      '/search',
    ]);
    expect(labels(identity)).not.toContain('로그');
    expect(labels(identity)).not.toContain('AI LAB');
  });
  it('직원 관리는 대표에게만 보인다', () => {
    for (const role of ['STAFF', 'LEAD'] as const)
      for (const department of ['service', 'lab'] as const)
        expect(hrefs({ role, department })).not.toContain('/admin/users');
  });
  it('모든 역할에 홈과 문서 검색이 있고 캘린더는 우측 도구에 있다', () => {
    for (const identity of [
      { role: 'ADMIN', department: null },
      { role: 'LEAD', department: 'service' },
      { role: 'STAFF', department: 'lab' },
    ] as const) {
      expect(labels(identity)).toContain('홈');
      expect(hrefs(identity)).not.toContain('/calendar');
      expect(hrefs(identity)).toContain('/search');
      expect(labels(identity).join(' ')).not.toContain('스페이스');
    }
  });
  it('모든 항목의 id와 경로는 중복되지 않는다', () => {
    const items = navItems({ role: 'ADMIN', department: null });
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(new Set(items.map((i) => i.href)).size).toBe(items.length);
  });
});

it('관리자 역할 값은 ADMIN이고 부서가 없다', () => {
  expect(normalizeIdentity({ role: 'ADMIN', department: 'lab' })).toEqual({
    role: 'ADMIN',
    department: null,
  });
});
