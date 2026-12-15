import { describe, expect, it } from 'vitest';
import { departmentDocuments } from '@/features/department/__fixtures__/board';
import type { DepartmentDocument } from '@/features/department/schemas/board';
import type { PreviewIdentity } from '@/features/department/utils/identity';
import { findTemplate } from '@/features/catalog/utils/templateCatalog';
import { recommendedNotes, workNoteActions } from './navigation';
import { workNotes } from './notes';

const staff = { role: 'STAFF', department: 'service' } as const;
const lab = { role: 'STAFF', department: 'lab' } as const;
const admin = { role: 'ADMIN', department: null } as const;
const reports: DepartmentDocument[] = [
  {
    ...departmentDocuments[0],
    id: 'service-approved',
    department: 'service',
    title: '서비스 확정 보고',
    status: '확정',
    updatedAt: '2026-12-07',
  },
  {
    ...departmentDocuments[0],
    id: 'lab-approved',
    department: 'lab',
    kind: 'lab_report',
    title: 'LAB 확정 보고',
    status: '확정',
    updatedAt: '2026-12-08',
  },
  {
    ...departmentDocuments[0],
    id: 'private-draft',
    department: 'lab',
    title: '아직 공개할 수 없는 초안',
    status: '작성',
    updatedAt: '2026-12-09',
  },
];

describe('업무 노트의 역할별 연결', () => {
  it('대표에게는 확정 보고만 연결하고 초안 제목·편집·평가 도구를 노출하지 않는다', () => {
    for (const note of workNotes) {
      const actions = workNoteActions(note.slug, admin, reports);
      expect(actions.map((a) => a.href)).toEqual([
        '/documents/lab-approved',
        '/reports',
      ]);
      expect(JSON.stringify(actions)).not.toContain('아직 공개할 수 없는');
    }
  });
  it('직원의 최근 보고는 더 최신인 다른 부서의 보고를 제외한다', () => {
    expect(workNoteActions('reading-reports', staff, reports)[0].href).toBe(
      '/documents/service-approved',
    );
    expect(workNoteActions('reading-reports', lab, reports)[0].href).toBe(
      '/documents/lab-approved',
    );
  });
  it('확정된 AI 보고가 없을 때 다른 종류의 보고를 AI 보고로 연결하지 않는다', () => {
    const actions = workNoteActions('model-comparison', admin, [
      reports[0],
      reports[2],
    ]);
    expect(actions).toHaveLength(1);
    expect(actions[0].href).toBe('/reports');
  });
  it('열람 가능한 확정 보고가 없어도 유효한 보고함·내 부서 보드를 제공한다', () => {
    expect(
      workNoteActions('reading-reports', admin, [reports[2]])[0].href,
    ).toBe('/reports');
    expect(
      workNoteActions('reading-reports', staff, [reports[1]])[0].href,
    ).toBe('/departments/service/board');
  });
  it.each<PreviewIdentity>([
    staff,
    lab,
    { role: 'LEAD', department: 'lab' },
    admin,
  ])('%o에 제안하는 템플릿·도구가 해당 역할에 허용된다', (identity) => {
    for (const note of workNotes) {
      for (const action of workNoteActions(note.slug, identity, reports)) {
        const url = new URL(action.href, 'https://papers.test');
        if (url.pathname === '/ai-lab') {
          expect(identity.role).not.toBe('ADMIN');
          expect(identity.department).toBe('lab');
        }
        const templateId = url.searchParams.get('template');
        if (templateId) {
          expect(identity.role).not.toBe('ADMIN');
          expect(url.pathname).toBe(
            `/departments/${identity.department}/documents/templates`,
          );
          const template = findTemplate(templateId);
          expect(template).toBeDefined();
          expect([
            '공통',
            identity.department === 'lab' ? 'LAB팀' : '서비스팀',
          ]).toContain(template!.label);
        }
      }
    }
  });
  it('추천 콘텐츠는 대표·서비스팀·LAB팀의 업무에 맞춰 달라진다', () => {
    expect(recommendedNotes(admin)[0].slug).toBe('reading-reports');
    expect(recommendedNotes(staff)[0].slug).toBe('weekly-report');
    expect(recommendedNotes(lab)[0].slug).toBe('model-comparison');
  });
  it('서비스팀은 AI 도구 대신 학습 분석 요청 양식으로 이어진다', () => {
    expect(workNoteActions('model-comparison', staff, reports)[0].href).toBe(
      '/departments/service/documents/templates?template=education-analysis',
    );
  });
});
