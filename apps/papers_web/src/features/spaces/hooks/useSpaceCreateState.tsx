'use client';
import { api } from "@/lib/api/client";
import { spaceColors } from "@/features/account/utils/settingsModel";

import { saveSpace, readSpaces } from "@/features/spaces/model/spacePreview";


import { useRef, useState } from 'react';
import { useSession } from '@/features/auth/api/session';

import { useRouter, useSearchParams } from 'next/navigation';

import { type PreviewGame } from '@/features/auth/components/AuthGamePicker';

import { steamId, type Color } from '@/features/spaces/model/spacePreview';
export function useSpaceCreateState({ first = false }: { first?: boolean }) {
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

 const spaceCreateFormOnSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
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
        };
 return { first, router, params, preview, companyChoice, setCompanyChoice, name, setName, avatar, setAvatar, session, account, accountError, busy, setBusy, submitting, savedId, link, setLink, color, setColor, linkError, setLinkError, saveError, setSaveError, nameError, setNameError, selected, setSelected, validateGame, spaceCreateFormOnSubmit };
}
export type SpaceCreateState = ReturnType<typeof useSpaceCreateState>;
