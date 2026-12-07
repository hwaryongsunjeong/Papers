'use client';
import { useRef, useState } from 'react';
import { useSession } from '@/features/auth/api/session';
import { api } from '@/lib/api/client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { Onboarding } from '@/app/(onboarding)/onboarding/Onboarding';
import { spaceColors } from '@/features/account/model/settingsModel';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { FormField } from '@/components/common/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AuthGamePicker,
  type PreviewGame,
} from '@/features/auth/components/AuthGamePicker';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';
import {
  saveSpace,
  readSpaces,
  steamId,
  type Color,
} from '@/features/spaces/model/spacePreview';

export function SpaceCreate({ first = false }: { first?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const preview = params.get('preview') === '1';
  const [companyChoice, setCompanyChoice] = useState(
    params.get('company') ?? '',
  );
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('');
  const session = useSession();
  const account = session.account;
  const accountError = session.error?.message;
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const savedId = useRef<string | null>(null);
  const [link, setLink] = useState('');
  const [color, setColor] = useState<Color>('차콜');
  const [linkError, setLinkError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [nameError, setNameError] = useState('');
  const [selected, setSelected] = useState<PreviewGame | null>(null);
  const validateGame = () =>
    link.trim() && !selected && !steamId(link.trim())
      ? '목록에서 게임을 선택하거나 Steam 상점 링크를 입력해 주세요.'
      : '';
  if (
    !preview &&
    account?.user &&
    !account.companies?.some(
      (company) => company.isAdministrator || company.role === 'admin',
    )
  ) {
    return (
      <Onboarding
        caption={
          <>
            팀이 함께할
            <br />
            공간을 준비해요
          </>
        }
        detail="관리자가 스페이스를 만들고 구성원을 초대해요."
        title="스페이스 추가하기"
        description="스페이스는 회사 관리자가 만들 수 있어요."
      >
        <div className="rounded-xl border bg-muted p-5 text-sm leading-7">
          <p>
            회사 관리자에게 새 스페이스를 요청해 주세요. 초대를 받으면 스페이스
            선택 메뉴에서 바로 참여할 수 있어요.
          </p>
          <p className="mt-3 text-muted-foreground">
            아직 최초 관리자를 등록하지 않았다면 홈의 관리자 등록 안내에서 먼저
            진행해 주세요.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/">홈으로 돌아가기</Link>
        </Button>
      </Onboarding>
    );
  }
  return (
    <Onboarding
      caption={
        <>
          게임 하나에
          <br />
          스페이스 하나예요
        </>
      }
      detail="스페이스에서 보고서를 쓰고, 유저 반응 보고서를 받아요."
      title={first ? '첫 스페이스 만들기' : '스페이스 추가하기'}
      description="운영 중인 게임 하나를 정해 스페이스로 만들어요."
    >
      <form
        method="post"
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          if (submitting.current || !account) return;
          setSaveError('');
          if (!account.user && !preview) {
            setSaveError('로그인한 뒤 스페이스를 만들어 주세요.');
            return;
          }
          if (!name.trim()) {
            setNameError('스페이스 이름을 입력해 주세요.');
            (
              event.currentTarget.elements.namedItem(
                'space',
              ) as HTMLInputElement
            )?.focus();
            return;
          }
          const invalidGame = validateGame();
          if (invalidGame) {
            setLinkError(invalidGame);
            document.getElementById('steam')?.focus();
            return;
          }
          if (
            !account.user &&
            readSpaces().some(
              (space) =>
                space.name === name.trim() && space.id !== savedId.current,
            )
          ) {
            setNameError('같은 이름의 스페이스가 있어요.');
            return;
          }
          const id = selected?.id ?? steamId(link.trim());
          const company = account?.companies?.find(
            (company) =>
              (company.isAdministrator || company.role === 'admin') &&
              (!companyChoice || company.id === companyChoice),
          );
          if (account.user && !company) {
            setSaveError('스페이스 생성은 회사 관리자만 할 수 있어요.');
            return;
          }
          submitting.current = true;
          setBusy(true);
          try {
            if (company && !savedId.current) {
              const created = await api<{ id: string }>(
                'identity',
                '/companies/' + company.id + '/spaces',
                {
                  method: 'POST',
                  csrf: account?.csrfToken,
                  body: {
                    name: name.trim(),
                    gameId: id,
                    color: spaceColors[color],
                  },
                },
              );
              savedId.current = created.id;
            }
            if (company && savedId.current) {
              await api(
                'identity',
                '/spaces/' + savedId.current + '/settings',
                {
                  method: 'PATCH',
                  csrf: account.csrfToken,
                  body: {
                    name: name.trim(),
                    gameId: id,
                    avatar,
                    color: spaceColors[color],
                  },
                },
              );
            }
            const spaceId =
              savedId.current ||
              (first && !readSpaces().length
                ? 'local'
                : 'local-' + crypto.randomUUID());
            saveSpace({
              name: name.trim(),
              color,
              steamAppId: id,
              avatar,
              id: spaceId,
              companyId: company?.id,
            });
          } catch (e) {
            setSaveError(
              e instanceof Error
                ? e.message
                : '스페이스를 저장하지 못했어요. 다시 시도해 주세요.',
            );
            return;
          } finally {
            submitting.current = false;
            setBusy(false);
          }
          if (account.user) await session.refresh();
          router.push(
            '/onboarding/invite' +
              (savedId.current ? '?space=' + savedId.current : '?preview=1'),
          );
        }}
      >
        <fieldset disabled={busy} className="contents">
          {account?.user &&
            (account.companies?.filter(
              (c) => c.isAdministrator || c.role === 'admin',
            ).length ?? 0) > 1 && (
              <FormField id="space-company" label="회사">
                <select
                  id="space-company"
                  value={
                    companyChoice ||
                    account.companies?.find(
                      (c) => c.isAdministrator || c.role === 'admin',
                    )?.id
                  }
                  onChange={(e) => setCompanyChoice(e.target.value)}
                >
                  {account.companies
                    ?.filter((c) => c.isAdministrator || c.role === 'admin')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </FormField>
            )}
          <SpaceAvatarPicker
            value={avatar}
            onChange={setAvatar}
            fallback={
              <span
                className="grid size-full place-items-center font-bold text-[#303036]"
                style={{ background: spaceColors[color] }}
              >
                {Array.from(name.trim() || '새 공간')
                  .slice(0, 2)
                  .join('')}
              </span>
            }
          />
          <SpaceColorPicker
            name={name}
            color={color}
            onChange={setColor}
            disabled={!!avatar}
            showIcon={false}
          />
          <FormField id="space" label="스페이스 이름" error={nameError}>
            <Input
              id="space"
              name="space"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameError('');
              }}
              onBlur={() =>
                setNameError(
                  name.trim() ? '' : '스페이스 이름을 입력해 주세요.',
                )
              }
              aria-invalid={!!nameError}
              aria-describedby={nameError ? 'space-message' : undefined}
              required
              pattern=".*\S.*"
              placeholder="테트리스RPG"
            />
          </FormField>
          <FormField
            id="steam"
            label="게임 또는 Steam 상점 링크 (선택)"
            help="나중에 스페이스 설정에서 연결해도 돼요."
            error={linkError}
          >
            <AuthGamePicker
              value={link}
              selected={selected}
              onSelect={(game) => {
                setSelected(game);
                setLinkError('');
              }}
              onChange={(value) => {
                setLink(value);
                setLinkError('');
              }}
              onBlur={() => setLinkError(validateGame())}
              invalid={!!linkError}
            />
          </FormField>
          {saveError && <p role="alert">{saveError}</p>}
          {accountError && (
            <div role="alert">
              <p>{accountError}</p>
              <button type="button" onClick={() => void session.refetch()}>
                다시 연결
              </button>
            </div>
          )}
          <Button type="submit" disabled={busy || !account || !!accountError}>
            {busy
              ? '스페이스를 만들고 있어요…'
              : !account && !accountError
                ? '계정을 확인하고 있어요…'
                : '스페이스 만들기'}
          </Button>
          <button
            className="pb-space-page-skip"
            type="button"
            onClick={() => router.push('/')}
          >
            {first ? '건너뛰기' : '취소'}
          </button>
        </fieldset>
      </form>
    </Onboarding>
  );
}
