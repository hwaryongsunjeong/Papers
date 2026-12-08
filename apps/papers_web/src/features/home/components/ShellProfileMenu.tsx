'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import { UserAvatar } from '@/components/common/UserAvatar';

import Link from 'next/link';

import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui';

import type { AppFrameState } from '../hooks/useAppFrame';
import { ShellProfileMenu } from './ShellProfileMenu';
export function ShellProfileMenu(model: AppFrameState) {
 const { product, logout, opened, setOpened, profile } = model;
 return (
          <DropdownMenu
            modal={false}
            open={opened === 'profile'}
            onOpenChange={(open) => setOpened(open ? 'profile' : '')}
          >
            <DropdownMenuTrigger asChild>
              <button
                className={homeClassNames("profile")}
                type="button"
                aria-label="내 계정 메뉴"
              >
                <UserAvatar
                  name={profile.name}
                  photo={product?.profile.avatar || undefined}
                  size="profile"
                  online
                />
                <span className={homeClassNames("wide")}>
                  <b>{profile.name}</b>
                  <small>{profile.email}</small>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className={homeClassNames("pb-shell-menu profileMenu min-w-[220px] rounded-xl border-[#454149] bg-[#2b282f] p-1.5 text-[#f4f1f4]")}
              side="top"
              align="start"
              sideOffset={12}
            >
              {[
                ['프로필', '/me'],
                ['계정 설정', '/me'],
                ['계정 전환', '/login'],
              ].map(([label, href]) => (
                <DropdownMenuItem
                  key={label}
                  asChild
                  className="focus:bg-[#423a45] focus:text-white"
                >
                  <Link href={href}>{label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                asChild
                className="text-red-300 data-[variant=destructive]:text-red-300 focus:bg-[#423a45]"
              >
                <Link
                  href="/"
                  onClick={(event) => {
                    if (!product) return;
                    event.preventDefault();
                    void logout();
                  }}
                >
                  로그아웃
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
 );
}
