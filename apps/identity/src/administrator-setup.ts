import { rows, fail, type Sql } from '@papers/server';

export type CompanySetup = {
  founder_user_id: string | null;
  administrator_initialized_at: Date | null;
};
export function canDesignateInitialAdministrator(
  company: CompanySetup,
  member: { id: string; role: string },
) {
  return (
    !company.administrator_initialized_at &&
    company.founder_user_id === member.id &&
    member.role === 'executive'
  );
}
export async function companySetup(db: Sql, id: string, lock = false) {
  const [company] = await rows<CompanySetup>(
    db,
    'SELECT founder_user_id,administrator_initialized_at FROM companies WHERE id=?' +
      (lock ? ' FOR UPDATE' : ''),
    [id],
  );
  if (!company) fail(404, 'COMPANY_NOT_FOUND', '회사를 찾을 수 없습니다.');
  return company;
}

export async function pendingAdministrator(db: Sql, companyId: string) {
  const [invite] = await rows<{ email: string; expiresAt: Date }>(
    db,
    'SELECT email,expires_at AS expiresAt FROM invites WHERE company_id=? AND bootstrap_admin=TRUE AND accepted_at IS NULL AND expires_at>UTC_TIMESTAMP(3) ORDER BY expires_at DESC LIMIT 1',
    [companyId],
  );
  return invite;
}
