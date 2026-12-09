import Link from 'next/link';
import { Building2, Mail, UserRound, ShieldCheck } from 'lucide-react';
import { UserAvatar } from '@/components/common/UserAvatar';
import type { PreviewIdentity } from '@/features/department/utils/identity';
export function ProfileIdentitySummary({
  profile,
  identity,
  settings,
}: {
  profile: { name: string; email: string; bio: string };
  identity: PreviewIdentity;
  settings: boolean;
}) {
  return (
    <aside className="overflow-hidden rounded-xl bg-[#e6ebf0]">
      <div className="flex h-24 items-start justify-between bg-[#344a5c] px-6 pt-5 text-white/85">
        <span className="text-[10px] tracking-[.2em]">PAPERS / PEOPLE</span>
        <Building2 size={18} strokeWidth={1.4} />
      </div>
      <div className="px-6 pb-6">
        <div className="-mt-10 mb-4 inline-flex rounded-full bg-[#e6ebf0] p-1.5">
          <UserAvatar name={profile.name} size="portrait" />
        </div>
        <h2 className="m-0 text-[24px] font-semibold tracking-tight">
          {profile.name}
        </h2>
        <p className="mt-2 text-[12px] text-[#40556a]">
          {identity.department === 'lab'
            ? 'LAB팀'
            : identity.department === 'service'
              ? '서비스팀'
              : 'Papers'}{' '}
          ·{' '}
          {identity.role === 'CEO'
            ? '대표'
            : identity.role === 'LEAD'
              ? '팀장'
              : '직원'}
        </p>
        <p className="mb-5 mt-4 whitespace-pre-wrap break-words text-[12px] leading-6 text-muted-foreground">
          {profile.bio || '소개를 추가해 동료들에게 담당 업무를 알려주세요.'}
        </p>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <Mail size={14} />
          <span className="min-w-0 break-all">
            {profile.email || '연락 이메일 미등록'}
          </span>
        </div>
        <nav className="mt-6 space-y-1">
          <Link
            href="/me"
            className={`flex items-center gap-2 rounded-lg p-3 text-sm ${!settings ? 'bg-[#344a5c] font-semibold text-white' : 'text-secondary-foreground hover:bg-white/60'}`}
          >
            <UserRound size={16} />내 프로필
          </Link>
          <Link
            href="/account/settings"
            className={`flex items-center gap-2 rounded-lg p-3 text-sm ${settings ? 'bg-[#344a5c] font-semibold text-white' : 'text-secondary-foreground hover:bg-white/60'}`}
          >
            <ShieldCheck size={16} />
            계정 설정
          </Link>
        </nav>
      </div>
    </aside>
  );
}
