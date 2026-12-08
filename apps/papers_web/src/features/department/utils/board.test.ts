import { describe, expect, it } from 'vitest';
import { departmentDocuments } from '../__fixtures__/board';
import { canReadDocument, canEditDocument, canTransition } from './board';
const staff = { role: 'STAFF', department: 'service' } as const;
const lead = { role: 'LEAD', department: 'service' } as const;
const ceo = { role: 'CEO', department: null } as const;
const draft = departmentDocuments[0];
describe('v8 부서 문서 화면 규칙', () => {
  it('직원은 자기 부서의 미승인 문서를 조회하고 다른 부서에는 접근하지 못한다', () => {
    expect(canReadDocument(staff, draft)).toBe(true);
    expect(canReadDocument(staff, { ...draft, department: 'lab' })).toBe(false);
  });
  it('대표에게는 부서와 관계없이 확정 문서만 보이며 수정·승인은 불가능하다', () => {
    expect(canReadDocument(ceo, draft)).toBe(false);
    expect(
      canReadDocument(ceo, { ...draft, department: 'lab', status: '확정' }),
    ).toBe(true);
    expect(canEditDocument(ceo, draft)).toBe(false);
    expect(canTransition(ceo, { ...draft, status: '검토중' }, '확정')).toBe(
      false,
    );
  });
  it('직원은 작성 완료·제출까지, 팀장은 검토 시작과 승인·반려를 처리한다', () => {
    expect(canTransition(staff, draft, '작성완료')).toBe(true);
    expect(canTransition(staff, draft, '확정')).toBe(false);
    expect(
      canTransition(staff, { ...draft, status: '작성완료' }, '검토대기'),
    ).toBe(true);
    expect(
      canTransition(staff, { ...draft, status: '검토대기' }, '검토중'),
    ).toBe(false);
    expect(
      canTransition(lead, { ...draft, status: '검토대기' }, '검토중'),
    ).toBe(true);
    expect(
      canTransition(
        lead,
        { ...draft, author: '김민서', status: '검토중' },
        '확정',
      ),
    ).toBe(true);
    expect(canTransition(lead, { ...draft, status: '검토중' }, '작성중')).toBe(
      true,
    );
  });
  it('정형 문서 및 검토가 시작된 문서는 편집할 수 없다', () => {
    expect(canEditDocument(staff, { ...draft, status: '작성완료' })).toBe(true);
    expect(canEditDocument(staff, { ...draft, status: '검토대기' })).toBe(
      false,
    );
    expect(
      canEditDocument(lead, { ...draft, kind: 'lms_summary', status: '확정' }),
    ).toBe(false);
    expect(
      canTransition(lead, { ...draft, kind: 'lms_summary' }, '작성완료'),
    ).toBe(false);
  });
});
