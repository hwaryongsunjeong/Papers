'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, ShieldCheck, Users } from 'lucide-react';
import { useProduct } from '@/features/workspace/model/ProductProvider';
export function CompanyNavigation() {
  const product = useProduct(),
    path = usePathname();
  if (!product) return null;
  const companies = product.account.companies ?? [];
  return (
    <>
      {companies
        .filter((c) => c.policyVersion === 2)
        .map((c) => (
          <div key={c.id}>
            {!!c.isOwner && (
              <Link
                className={homeClassNames("navitem")}
                aria-label={c.name + ' 관리자 관리'}
                aria-current={
                  path === `/companies/${c.id}/administrators`
                    ? 'page'
                    : undefined
                }
                href={`/companies/${c.id}/administrators`}
              >
                <ShieldCheck size={18} />
                <span className={homeClassNames("wide")}>
                  {companies.length > 1 ? c.name + ' · 관리자' : '관리자 관리'}
                </span>
              </Link>
            )}
            {!!c.isAdministrator && (
              <Link
                className={homeClassNames("navitem")}
                aria-label={c.name + ' 사원 관리'}
                aria-current={
                  path === `/companies/${c.id}/employees` ? 'page' : undefined
                }
                href={`/companies/${c.id}/employees`}
              >
                <Users size={18} />
                <span className={homeClassNames("wide")}>
                  {companies.length > 1 ? c.name + ' · 사원' : '사원 관리'}
                </span>
              </Link>
            )}
          </div>
        ))}
      {product.account.canCreateCompany !== false && (
        <Link
          className={homeClassNames("navitem")}
          href="/onboarding/company"
          aria-label="회사 만들기"
        >
          <Building2 size={18} />
          <span className={homeClassNames("wide")}>회사 만들기</span>
        </Link>
      )}
    </>
  );
}
