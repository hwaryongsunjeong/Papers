import { describe, expect, it } from 'vitest';
import { departmentDocuments } from '../__fixtures__/board';
import { departmentDocumentSchema, stages } from '../schemas/board';
import { canReadDocument, canEditDocument, canTransition } from './board';
const staff = { role: 'STAFF', department: 'service' } as const;
const lead = { role: 'LEAD', department: 'service' } as const;
const admin = { role: 'ADMIN', department: null } as const;
const draft = departmentDocuments[0];
describe('부서 문서의 작성·검토·확정·반려 흐름', () => {
  it('업무 상태는 네 가지이며 자동 저장 여부와 분리한다', () => {
    expect(stages).toEqual(['작성', '검토', '확정', '반려']);
    expect(canEditDocument(staff, draft)).toBe(true);
    expect(canEditDocument(staff, { ...draft, status: '반려' })).toBe(true);
    expect(canEditDocument(staff, { ...draft, status: '검토' })).toBe(false);
  });
  it('대표는 확정 문서만 조회하며 상태 변경·수정은 할 수 없다', () => {
    expect(canReadDocument(admin, draft)).toBe(false);
    expect(canReadDocument(admin, { ...draft, status: '반려' })).toBe(false);
    expect(
      canReadDocument(admin, { ...draft, department: 'lab', status: '확정' }),
    ).toBe(true);
    expect(canEditDocument(admin, draft)).toBe(false);
    expect(canTransition(admin, { ...draft, status: '검토' }, '확정')).toBe(
      false,
    );
  });
  it('직원은 작성·반려에서 검토를 요청하고 팀장만 확정·반려한다', () => {
    expect(canTransition(staff, draft, '검토')).toBe(true);
    expect(canTransition(staff, { ...draft, status: '반려' }, '검토')).toBe(
      true,
    );
    expect(canTransition(staff, { ...draft, status: '검토' }, '확정')).toBe(
      false,
    );
    expect(canTransition(lead, { ...draft, status: '검토' }, '반려')).toBe(
      true,
    );
    expect(
      canTransition(
        lead,
        { ...draft, author: '김민서', status: '검토' },
        '확정',
      ),
    ).toBe(true);
    expect(canTransition(lead, { ...draft, status: '확정' }, '작성')).toBe(
      false,
    );
  });
  it('자동 보고서는 같은 부서 팀장만 확정·반려하며, 반려 후에도 읽기 전용이다', () => {
    const review = { ...draft, kind: 'lms_parent', status: '검토' } as const;
    expect(canTransition(staff, review, '확정')).toBe(false);
    expect(canTransition(lead, review, '확정')).toBe(true);
    expect(canTransition(lead, review, '반려')).toBe(true);
    expect(canTransition(lead, { ...review, status: '반려' }, '검토')).toBe(
      false,
    );
    expect(canEditDocument(lead, { ...review, status: '반려' })).toBe(false);
  });
  it('다른 부서와 자동 생성 문서의 수정·재요청을 막는다', () => {
    expect(canReadDocument(staff, { ...draft, department: 'lab' })).toBe(false);
    expect(
      canTransition(
        lead,
        { ...draft, department: 'lab', status: '검토' },
        '확정',
      ),
    ).toBe(false);
    expect(canEditDocument(lead, { ...draft, kind: 'lms_summary' })).toBe(
      false,
    );
    expect(canTransition(lead, { ...draft, kind: 'lms_summary' }, '검토')).toBe(
      false,
    );
  });
  it.each([
    ['작성중', '작성'],
    ['작성완료', '작성'],
    ['검토대기', '검토'],
    ['검토중', '검토'],
  ])('이전 %s 문서를 %s로 읽으면서 내용은 보존한다', (before, after) => {
    const migrated = departmentDocumentSchema.parse({
      ...draft,
      status: before,
    });
    expect(migrated.status).toBe(after);
    expect(migrated.body).toBe(draft.body);
    expect(migrated.id).toBe(draft.id);
  });
  it('이전에 작성중+사유로 저장한 반려 문서는 반려 칸으로 복구한다', () => {
    const migrated = departmentDocumentSchema.parse({
      ...draft,
      status: '작성중',
      reason: '일정 보완',
    });
    expect(migrated.status).toBe('반려');
    expect(migrated.reason).toBe('일정 보완');
  });
});
