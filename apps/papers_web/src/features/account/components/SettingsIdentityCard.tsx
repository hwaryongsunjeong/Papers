'use client';
import { canManageCompany } from '@/features/company/utils/permissions';
import { spaceTextColor } from '@/features/spaces/utils/spaceAppearance';
import Image from 'next/image';

import Link from 'next/link';

import { Settings, UserRound, ShieldCheck } from 'lucide-react';

import type { ServerSettingsState } from '../hooks/useServerSettingsState';
export function SettingsIdentityCard(model: ServerSettingsState) {
 const { account, spaceId, space, canEdit, company, displayName, photo } = model;
 return (
<aside className="min-w-0 rounded-2xl border border-border bg-background p-5 max-[681px]:p-4">
            <div className="flex items-center gap-4 lg:block">
              <div
                className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-primary text-2xl font-bold text-white lg:mb-5"
                style={
                  space
                    ? {
                        background: space.color,
                        color: spaceTextColor(space.color),
                      }
                    : undefined
                }
              >
                {photo ? (
                  <Image
                    unoptimized
                    width={320}
                    height={320}
                    src={photo}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  displayName.slice(0, 2)
                )}
              </div>
              <div>
                <h2 className="break-words text-lg font-bold">{displayName}</h2>
                <p className="mt-1 break-all text-sm text-muted-foreground">
                  {spaceId ? '팀의 문서와 보고서 공간' : account.user?.email}
                </p>
              </div>
            </div>
            <div className="mt-6 border-t border-border pt-5">
              <p className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0" />
                {spaceId
                  ? canEdit
                    ? '관리자 · 설정 변경 가능'
                    : '구성원 · 설정 보기'
                  : '내 계정 설정'}
              </p>
              <nav className="space-y-2" aria-label="계정 설정 이동">
                {(company?.policyVersion === 2
                  ? company.isOwner
                  : canManageCompany(company)) && (
                  <Link
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                    href={
                      company?.policyVersion === 2
                        ? '/companies/' + company.id + '/administrators'
                        : '/onboarding/administrator?company=' + company?.id
                    }
                  >
                    <ShieldCheck className="size-4 shrink-0" />
                    관리자 계정 추가
                  </Link>
                )}
                <Link
                  href="/me"
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                >
                  <UserRound className="size-4 shrink-0" />내 프로필
                </Link>
                {account.spaces?.map((s) => (
                  <Link
                    key={s.id}
                    href={'/spaces/' + s.id + '/settings'}
                    aria-current={s.id === spaceId ? 'page' : undefined}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted aria-[current=page]:bg-muted"
                  >
                    <Settings className="size-4 shrink-0" />
                    <span className="truncate">{s.name}</span>
                  </Link>
                ))}
              </nav>
            </div>
          </aside>
 );
}
