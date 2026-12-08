'use client';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { toast } from '@/store/toast-store';
import { removeSpaceQueries } from "@/lib/api/query-client";

import { canManageCompany } from '@/features/company/utils/permissions';

import { useEffect, useRef, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { apiKey, invalidateSpace, sessionKey } from '@/lib/api/query-client';
import { useRouter } from 'next/navigation';

import { api, type Account } from '@/lib/api/client';

import { emptyPasswords, profileBody, spaceBody, type Profile, type SpaceSettings } from '@/features/account/utils/settingsModel';
export function useServerSettingsState({
  account,
  spaceId,
  initialTab,
  initialProfile,
  initialSpace,
}: {
  account: Account;
  spaceId?: string;
  initialTab?: string;
  initialProfile?: Profile;
  initialSpace?: SpaceSettings;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState<Profile | null>(
    initialProfile ?? null,
  );
  const [savedProfile, saveProfile] = useState<Profile | null>(
    initialProfile ?? null,
  );
  const [space, setSpace] = useState<SpaceSettings | null>(
    initialSpace ?? null,
  );
  const [savedSpace, saveSpace] = useState<SpaceSettings | null>(
    initialSpace ?? null,
  );
  const [passwords, setPasswords] = useState(emptyPasswords);
  const tabs = spaceId
    ? ['일반', '유저 반응 보고서']
    : ['프로필', '알림', '보안'];
  const [tab, setTab] = useState(
    spaceId
      ? '일반'
      : initialTab === 'security'
        ? '보안'
        : initialTab === 'notifications'
          ? '알림'
          : '프로필',
  );
  const mutation = useApiMutation({ mutationFn: (action: () => Promise<void>) => action(), errorToast: false });
  const busy = mutation.isPending;
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const notice = '';
  const setNotice = (message: string) => { if (message) toast.success(message); };
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleted, setDeleted] = useState(false);
  const canEdit = !spaceId || canManageCompany(space);
  const dirty =
    !deleted &&
    (JSON.stringify(profile) !== JSON.stringify(savedProfile) ||
      JSON.stringify(space) !== JSON.stringify(savedSpace) ||
      Object.values(passwords).some(Boolean));
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty]);
  async function run(action: () => Promise<void>, deletion = false) {
    if (busyRef.current) return;
    busyRef.current = true;
    setError('');
    setNotice('');
    setDeleteError('');
    try {
      await mutation.mutateAsync(action);
    } catch (e) {
      (deletion ? setDeleteError : setError)(
        e instanceof Error
          ? e.message
          : '저장하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      busyRef.current = false;
    }
  }
  async function submit() {
    await run(async () => {
      if (tab === '보안') {
        if (passwords.next !== passwords.confirm)
          throw new Error('새 비밀번호가 일치하지 않습니다.');
        await api('identity', '/account/password', {
          method: 'POST',
          csrf: account.csrfToken,
          body: {
            currentPassword: passwords.current,
            newPassword: passwords.next,
          },
        });
        setPasswords(emptyPasswords);
        setNotice('비밀번호를 변경하고 다른 기기에서 로그아웃했어요.');
        return;
      }
      if (profile) {
        const result = await api<Profile>('identity', '/account/profile', {
          method: 'PATCH',
          csrf: account.csrfToken,
          body:
            tab === '알림'
              ? { notifications: profile.notifications }
              : profileBody(profile),
        });
        saveProfile(result);
        queryClient.setQueryData(
          apiKey(account.user!.id, 'identity', '/account/profile'),
          result,
        );
        queryClient.setQueryData<Account>(sessionKey, (current) =>
          current?.user
            ? { ...current, user: { ...current.user, name: result.name } }
            : current,
        );
        setProfile((current) =>
          current
            ? tab === '알림'
              ? { ...current, notifications: result.notifications }
              : { ...result, notifications: current.notifications }
            : result,
        );
      } else if (space && spaceId) {
        const result = await api<SpaceSettings>(
          'identity',
          '/spaces/' + spaceId + '/settings',
          {
            method: 'PATCH',
            csrf: account.csrfToken,
            body: tab === '일반' ? spaceBody(space) : { report: space.report },
          },
        );
        saveSpace(result);
        queryClient.setQueryData(
          apiKey(
            account.user!.id,
            'identity',
            '/spaces/' + spaceId + '/settings',
          ),
          result,
        );
        await invalidateSpace(queryClient, account.user!.id, spaceId);
        queryClient.setQueryData<Account>(sessionKey, (current) =>
          current
            ? {
                ...current,
                spaces: current.spaces?.map((s) =>
                  s.id === spaceId
                    ? {
                        ...s,
                        name: result.name,
                        color: result.color,
                        gameId: result.gameId,
                      }
                    : s,
                ),
              }
            : current,
        );
        setSpace((current) =>
          current
            ? tab === '일반'
              ? { ...result, report: current.report }
              : { ...current, report: result.report }
            : result,
        );
      }
      setNotice('변경 사항을 저장했어요.');
    });
  }
  function cancel() {
    if (profile && savedProfile)
      setProfile(
        tab === '알림'
          ? { ...profile, notifications: savedProfile.notifications }
          : tab === '프로필'
            ? { ...savedProfile, notifications: profile.notifications }
            : profile,
      );
    if (space && savedSpace)
      setSpace(
        tab === '일반'
          ? { ...savedSpace, report: space.report }
          : { ...space, report: savedSpace.report },
      );
    if (tab === '보안') setPasswords(emptyPasswords);
    setError('');
    setNotice('이 탭의 변경 사항을 취소했어요.');
  }
  const company =
    account.companies?.find((c) => c.id === space?.companyId) ??
    account.companies?.[0];
  const displayName =
    savedSpace?.name ?? savedProfile?.name ?? account.user?.name ?? '';
  const photo = space?.avatar ?? profile?.avatar;
  const loaded = spaceId ? !!space : !!profile;
  
 const deleteSpaceDialogOnSubmit = (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            void run(async () => {
              await api('identity', '/spaces/' + spaceId, {
                method: 'DELETE',
                csrf: account.csrfToken,
                body: { confirmName },
              });
              await removeSpaceQueries(queryClient, account.user!.id, spaceId!);
              queryClient.setQueryData<Account>(sessionKey, (current) =>
                current
                  ? {
                      ...current,
                      spaces: current.spaces?.filter(
                        (item) => item.id !== spaceId,
                      ),
                    }
                  : current,
              );
              setDeleted(true);
              setDeleteOpen(false);
              router.replace('/');
            }, true);
          };
 return { account, spaceId, initialTab, initialProfile, initialSpace, router, queryClient, profile, setProfile, savedProfile, saveProfile, space, setSpace, savedSpace, saveSpace, passwords, setPasswords, tabs, tab, setTab, busy, busyRef, error, setError, notice, setNotice, deleteOpen, setDeleteOpen, confirmName, setConfirmName, deleteError, setDeleteError, deleted, setDeleted, canEdit, dirty, run, submit, cancel, company, displayName, photo, loaded, deleteSpaceDialogOnSubmit };
}
export type ServerSettingsState = ReturnType<typeof useServerSettingsState>;
