'use client';
import { authClassNames } from "@/features/auth/components/authStyles";


import { spaceColors } from '@/features/account/utils/settingsModel';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { FormField } from '@/components/common/FormField';
import { Button, Input } from '@/components/ui';
import { AuthGamePicker } from '@/features/auth/components/AuthGamePicker';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';

import type { SpaceCreateState } from '../hooks/useSpaceCreateState';
export function SpaceCreateForm(model: SpaceCreateState) {
 const { first, router, companyChoice, setCompanyChoice, name, setName, avatar, setAvatar, session, account, accountError, busy, link, setLink, color, setColor, linkError, setLinkError, saveError, nameError, setNameError, selected, setSelected, validateGame, spaceCreateFormOnSubmit } = model;
 return (
<form
        method="post"
        noValidate
        onSubmit={spaceCreateFormOnSubmit}
      >
        <fieldset disabled={busy} className={authClassNames("contents")}>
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
                className={authClassNames("grid size-full place-items-center font-bold text-[#303036]")}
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
            className={authClassNames("pb-space-page-skip")}
            type="button"
            onClick={() => router.push('/')}
          >
            {first ? '건너뛰기' : '취소'}
          </button>
        </fieldset>
      </form>
 );
}
