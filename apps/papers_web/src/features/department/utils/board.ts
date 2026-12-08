import type { PreviewIdentity } from './identity';
import type { DepartmentDocument, Stage } from '../schemas/board';
export function canReadDocument(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
) {
  return identity.role === 'CEO'
    ? doc.status === '확정'
    : identity.department === doc.department;
}
export function canEditDocument(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
) {
  return (
    identity.role !== 'CEO' &&
    identity.department === doc.department &&
    doc.kind === 'general' &&
    ['작성중', '작성완료'].includes(doc.status)
  );
}
export function canTransition(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
  target: Stage,
) {
  if (
    identity.role === 'CEO' ||
    identity.department !== doc.department ||
    doc.kind !== 'general'
  )
    return false;
  if (doc.status === '작성중' && target === '작성완료') return true;
  if (doc.status === '작성완료' && target === '검토대기') return true;
  return (
    identity.role === 'LEAD' &&
    ((doc.status === '검토대기' && target === '검토중') ||
      (doc.status === '검토중' && ['확정', '작성중'].includes(target)))
  );
}
