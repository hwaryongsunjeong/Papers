// 기획서 v7 4장: 부서 2개(서비스팀·LAB팀)와 역할 3개(ADMIN·LEAD·STAFF).
// 서버가 없는 화면 단계라 신원은 프리뷰 값이며 서버 권한을 대신하지 않는다.
// 실제 권한은 API에서 항상 검사한다 (기획서 5장).

export type DepartmentKey = 'service' | 'lab';
export type Role = 'ADMIN' | 'LEAD' | 'STAFF';
export type PreviewIdentity = {
  role: Role;
  /** 관리자(ADMIN)는 부서가 없다. */
  department: DepartmentKey | null;
};

export const departmentKeys: readonly DepartmentKey[] = ['service', 'lab'];
export const departmentName: Record<DepartmentKey, string> = {
  service: '서비스팀',
  lab: 'LAB팀',
};
export const roleName: Record<Role, string> = {
  ADMIN: '관리자', // 2026-12-14 팀 결정: 대표 대신 관리자(ADMIN)로 부른다.
  LEAD: '팀장',
  STAFF: '직원',
};

// DEFAULT: 프리뷰 기본 신원은 서비스팀 직원이다.
export const defaultIdentity: PreviewIdentity = {
  role: 'STAFF',
  department: 'service',
};

const isRole = (value: unknown): value is Role =>
  value === 'ADMIN' || value === 'LEAD' || value === 'STAFF';
const isDepartment = (value: unknown): value is DepartmentKey =>
  value === 'service' || value === 'lab';

/** 저장된 값이나 사용자 입력을 항상 유효한 신원으로 맞춘다. */
export function normalizeIdentity(value: unknown): PreviewIdentity {
  if (typeof value !== 'object' || value === null || !('role' in value))
    return defaultIdentity;
  const { role, department } = value as Record<string, unknown>;
  if (!isRole(role)) return defaultIdentity;
  if (role === 'ADMIN') return { role, department: null };
  return {
    role,
    department: isDepartment(department) ? department : 'service',
  };
}

export type NavIcon =
  'home' | 'board' | 'learning' | 'lab' | 'documents' | 'users' | 'search';
export type NavItem = {
  children?: { label: string; href: string }[];
  id: string;
  label: string;
  href: string;
  icon: NavIcon;
};

/** 기획서 v7 5·6장: 역할·부서별 메뉴. 관리자는 작성·대시보드·AI LAB 메뉴가 없다. */
export function navItems(identity: PreviewIdentity): NavItem[] {
  const items: NavItem[] = [
    { id: 'home', label: '홈', href: '/', icon: 'home' },
  ];
  if (identity.role === 'ADMIN') {
    items.push({
      id: 'reports',
      label: '보고받은 문서',
      href: '/reports',
      icon: 'documents',
    });
    items.push({
      id: 'admin-users',
      label: '직원 관리',
      href: '/admin/users',
      icon: 'users',
    });
  } else {
    const department = identity.department ?? 'service';
    items.push({
      id: 'board',
      label: '칸반 보드',
      href: `/departments/${department}/board`,
      icon: 'board',
    });
    items.push({
      id: 'document-library',
      label: '문서',
      href: `/departments/${department}/documents`,
      icon: 'documents',
      children: [
        {
          label: '템플릿',
          href: `/departments/${department}/documents/templates`,
        },
        { label: '블록', href: `/departments/${department}/documents/blocks` },
      ],
    });
    if (department === 'service')
      // 서비스팀 로그: 미니 LMS(apps/lms_web)가 보내는 학생·강좌 학습 로그를 본다.
      items.push({
        id: 'logs',
        label: '로그',
        href: `/departments/${department}/learning-logs`,
        icon: 'learning',
        children: [
          {
            label: '학생 로그',
            href: `/departments/${department}/learning-logs/students`,
          },
          {
            label: '강좌 로그',
            href: `/departments/${department}/learning-logs/courses`,
          },
        ],
      });
    else
      items.push({
        id: 'ai-lab',
        label: 'AI LAB',
        href: '/ai-lab',
        icon: 'lab',
      });
  }
  items.push({
    id: 'search',
    label: '문서 검색',
    href: '/search',
    icon: 'search',
  });
  return items;
}
