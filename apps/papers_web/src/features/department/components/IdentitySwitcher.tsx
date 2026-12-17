'use client';
import { homeClassNames } from '@/features/home/components/homeStyles';

import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import {
  departmentKeys,
  departmentName,
  roleName,
  type Role,
} from '@/features/department/utils/identity';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';

const roles: readonly Role[] = ['STAFF', 'LEAD', 'ADMIN'];

/** 화면 확인용 부서·역할 전환. 서버 연동 전의 프리뷰이며 실제 권한이 아니다. */
export function IdentitySwitcher({
  compact,
  open,
  onOpenChange,
}: {
  compact: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { identity, authenticated, setRole, setDepartment } =
    usePreviewIdentity();
  const title = identity.department
    ? departmentName[identity.department]
    : '전체 부서';
  if (authenticated)
    return (
      <div className={homeClassNames('workspace')}>
        <Building2 size={18} aria-hidden />
        <span className={homeClassNames('wide')}>
          <b>{title}</b>
          <small>{roleName[identity.role]}</small>
        </span>
      </div>
    );
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          className={homeClassNames('workspace')}
          type="button"
          aria-label={`부서·역할 전환 (프리뷰), 현재 ${title} ${roleName[identity.role]}`}
        >
          <Building2 size={18} />
          <span className={homeClassNames('wide')}>
            <b>{title}</b>
            <small>{roleName[identity.role]} · 프리뷰</small>
          </span>
          <ChevronsUpDown
            className={homeClassNames('wide workspaceChevron')}
            size={14}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-60 border-0 bg-[#262629] p-2 text-zinc-100 shadow-[0_16px_48px_#0004] [&_[data-slot=dropdown-menu-label]]:px-3 [&_[data-slot=dropdown-menu-label]]:py-2 [&_[data-slot=dropdown-menu-label]]:text-xs [&_[data-slot=dropdown-menu-label]]:font-normal [&_[data-slot=dropdown-menu-label]]:text-zinc-400"
        side={compact ? 'right' : 'bottom'}
        align="start"
        sideOffset={8}
      >
        <DropdownMenuLabel>역할 · 화면 미리보기</DropdownMenuLabel>
        {roles.map((role) => (
          <DropdownMenuItem
            key={role}
            onSelect={() => setRole(role)}
            className="my-0.5 min-h-9 justify-between rounded-md border-0 px-3 text-xs focus:bg-white/10 focus:text-white data-[selected=true]:bg-white/10 data-[selected=true]:text-white"
            data-selected={identity.role === role}
          >
            <span>{roleName[role]}</span>
            {identity.role === role && <Check size={16} />}
          </DropdownMenuItem>
        ))}
        {identity.role !== 'ADMIN' && (
          <>
            <DropdownMenuSeparator className="mx-3 my-2 bg-white/10" />
            <DropdownMenuLabel>부서</DropdownMenuLabel>
            {departmentKeys.map((key) => (
              <DropdownMenuItem
                key={key}
                onSelect={() => setDepartment(key)}
                className="my-0.5 min-h-9 justify-between rounded-md border-0 px-3 text-xs focus:bg-white/10 focus:text-white data-[selected=true]:bg-white/10 data-[selected=true]:text-white"
                data-selected={identity.department === key}
              >
                <span>{departmentName[key]}</span>
                {identity.department === key && <Check size={16} />}
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
