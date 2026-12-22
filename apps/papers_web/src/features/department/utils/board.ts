import type { PreviewIdentity } from './identity';
import type { DepartmentDocument, Stage } from '../schemas/board';
export function canReadDocument(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
) {
  return identity.role === 'ADMIN'
    ? doc.status === '확정'
    : identity.department === doc.department;
}
export function canEditDocument(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
) {
  return (
    identity.role !== 'ADMIN' &&
    identity.department === doc.department &&
    doc.kind === 'general' &&
    ['작성', '반려'].includes(doc.status)
  );
}
export function canTransition(
  identity: PreviewIdentity,
  doc: DepartmentDocument,
  target: Stage,
) {
  if (identity.role === 'ADMIN' || identity.department !== doc.department)
    return false;
  if (
    doc.kind === 'general' &&
    ['작성', '반려'].includes(doc.status) &&
    target === '검토'
  )
    return true;
  return (
    identity.role === 'LEAD' &&
    doc.status === '검토' &&
    ['확정', '반려'].includes(target)
  );
}
