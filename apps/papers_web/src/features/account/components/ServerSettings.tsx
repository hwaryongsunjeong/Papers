'use client';
import { PageTitle } from '@/components/common/PageTitle';

import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import { useServerSettingsState } from '../hooks/useServerSettingsState';
import { SettingsIdentityCard } from './SettingsIdentityCard';
import { SettingsFormPanel } from './SettingsFormPanel';
import { DeleteSpaceDialog } from './DeleteSpaceDialog';
export function ServerSettings(
  props: Parameters<typeof useServerSettingsState>[0],
) {
  const model = useServerSettingsState(props);
  const { spaceId, busy, dirty, company } = model;
  return (
    <section
      // data-page: 셸 main의 여백을 없애는 home.css 규칙이 찾는다
      data-page="account-settings"
      className="min-h-full min-w-0 bg-background pb-8 text-foreground [&_textarea]:min-h-24 [&_[data-slot=button]]:h-auto [&_[data-slot=button]]:min-h-9 [&_[data-slot=button]]:px-3.5 [&_[data-slot=button]]:py-2 [&_[data-slot=button]]:text-caption [&_[data-slot=button]]:leading-5"
      onClickCapture={(e) => {
        const link =
          e.target instanceof Element ? e.target.closest('a[href]') : null;
        if (
          link &&
          (busy ||
            (dirty &&
              !window.confirm(
                '저장하지 않은 변경 사항이 있어요. 페이지를 이동할까요?',
              )))
        )
          e.preventDefault();
      }}
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background px-5 py-4 md:px-9">
        <Link
          href="/"
          className="flex items-center gap-2 text-sm text-foreground"
        >
          <ArrowLeft className="size-4 shrink-0" />
          워크스페이스로
        </Link>
        <span className="text-sm font-semibold">
          Papers · {company?.name ?? '내 계정'}
        </span>
      </header>
      <div className="mx-auto w-full max-w-[1120px] p-5 max-[681px]:px-4 max-[401px]:px-3 max-[401px]:py-4 md:p-8">
        <div className="mb-7">
          <p className="mb-2 text-xs text-muted-foreground">
            계정과 스페이스 관리
          </p>
          <PageTitle className="text-2xl font-bold">
            {spaceId ? '스페이스 설정' : '내 프로필'}
          </PageTitle>
        </div>
        <div className="grid items-start gap-6 max-[681px]:gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <SettingsIdentityCard {...model} />
          <SettingsFormPanel {...model} />
        </div>
      </div>
      <DeleteSpaceDialog {...model} />
    </section>
  );
}
