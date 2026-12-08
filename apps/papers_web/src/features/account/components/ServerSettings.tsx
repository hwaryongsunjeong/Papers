'use client';
import { canManageCompany } from '@/features/company/utils/permissions';

import { spaceTextColor } from '@/features/spaces/model/spaceAppearance';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import {
  apiKey,
  invalidateSpace,
  removeSpaceQueries,
  sessionKey,
} from '@/lib/api/query-client';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Settings, UserRound, ShieldCheck } from 'lucide-react';
import { api, type Account } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { AccountTabs } from '@/features/account/components/AccountTabs';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { inputClass } from '@/features/workspace/model/fields';
import {
  SettingsField,
  SettingSwitch,
  ProfileFields,
  SpaceFields,
  PasswordFields,
} from '@/features/account/components/SettingsFields';
import {
  emptyPasswords,
  profileBody,
  spaceBody,
  type Profile,
  type SpaceSettings,
} from '@/features/account/model/settingsModel';

export function ServerSettings({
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
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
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
    setBusy(true);
    setError('');
    setNotice('');
    setDeleteError('');
    try {
      await action();
    } catch (e) {
      (deletion ? setDeleteError : setError)(
        e instanceof Error
          ? e.message
          : '저장하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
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
  return (
    <section
      // data-page: 셸 main의 여백을 없애는 home.css 규칙이 찾는다
      data-page="account-settings"
      className="min-h-full min-w-0 bg-muted pb-8 text-foreground [&_textarea]:min-h-24 [&_[data-slot=button]]:h-auto [&_[data-slot=button]]:min-h-9 [&_[data-slot=button]]:px-3.5 [&_[data-slot=button]]:py-2 [&_[data-slot=button]]:text-caption [&_[data-slot=button]]:leading-5"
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
      <div className="mx-auto w-full max-w-[1160px] p-5 max-[681px]:px-4 max-[401px]:px-3 max-[401px]:py-4 md:p-8">
        <div className="mb-7">
          <p className="mb-2 text-xs text-muted-foreground">
            계정과 스페이스 관리
          </p>
          <h1 className="text-2xl font-bold">
            {spaceId ? '스페이스 설정' : '내 프로필'}
          </h1>
        </div>
        <div className="grid items-start gap-6 max-[681px]:gap-4 lg:grid-cols-[224px_minmax(0,1fr)]">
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
          <section className="min-w-0 rounded-2xl border border-border bg-background p-5 max-[681px]:p-4 md:p-7">
            {!loaded ? (
              <div className="space-y-4 py-8">
                {error ? (
                  <>
                    <p role="alert">{error}</p>
                    <Button onClick={() => router.refresh()}>다시 연결</Button>
                  </>
                ) : (
                  <p role="status">설정을 불러오고 있어요.</p>
                )}
              </div>
            ) : (
              <>
                <AccountTabs
                  items={tabs}
                  value={tab}
                  onChange={(next) => {
                    if (!busy) {
                      setTab(next);
                      setError('');
                      setNotice('');
                    }
                  }}
                >
                  <h2 className="mt-7 text-lg font-bold">{tab}</h2>
                  <p className="mb-7 mt-2 text-sm text-muted-foreground">
                    {spaceId
                      ? tab === '일반'
                        ? '스페이스의 이름과 모습을 관리하세요.'
                        : '연결한 게임의 유저 반응 보고서 수신 설정을 관리하세요.'
                      : tab === '프로필'
                        ? '동료들이 나를 알아볼 수 있도록 프로필을 채워 보세요.'
                        : tab === '알림'
                          ? '받고 싶은 소식을 선택하세요.'
                          : '계정을 안전하게 관리하세요.'}
                  </p>
                  {!canEdit && (
                    <p className="mb-5 rounded-lg bg-muted p-3 text-sm">
                      설정 변경은 회사 관리자에게 요청해 주세요.
                    </p>
                  )}
                  <form
                    method="post"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submit();
                    }}
                  >
                    <fieldset
                      disabled={busy || !canEdit}
                      className="m-0 min-w-0 border-0 p-0"
                    >
                      {tab === '프로필' && profile && (
                        <ProfileFields
                          value={profile}
                          onChange={setProfile}
                          email={account.user?.email ?? ''}
                        />
                      )}
                      {tab === '보안' && (
                        <PasswordFields
                          value={passwords}
                          onChange={setPasswords}
                        />
                      )}
                      {tab === '알림' && profile && (
                        <>
                          {(
                            [
                              [
                                'documentStatus',
                                '문서 상태 변경',
                                '선호만 저장돼요. 현재 앱 내 문서 알림은 이 설정과 관계없이 표시돼요.',
                              ],
                              [
                                'reportArrival',
                                '보고서 도착',
                                '선호만 저장돼요. 보고서 알림 발송은 아직 준비 중이에요.',
                              ],
                              [
                                'comments',
                                '댓글과 답글',
                                '선호만 저장돼요. 현재 앱 내 댓글 알림은 이 설정과 관계없이 표시돼요.',
                              ],
                            ] as const
                          ).map(([key, title, description]) => (
                            <SettingSwitch
                              key={key}
                              title={title}
                              description={description}
                              checked={profile.notifications[key]}
                              onChange={(value) =>
                                setProfile({
                                  ...profile,
                                  notifications: {
                                    ...profile.notifications,
                                    [key]: value,
                                  },
                                })
                              }
                            />
                          ))}
                        </>
                      )}
                      {tab === '일반' && space && (
                        <SpaceFields value={space} onChange={setSpace} />
                      )}
                      {tab === '유저 반응 보고서' && space && (
                        <>
                          <SettingSwitch
                            title="유저 반응 보고서 받기"
                            description="게임이 연결되면 이 설정을 보고서 수신에 사용해요."
                            checked={space.report.enabled}
                            onChange={(enabled) =>
                              setSpace({
                                ...space,
                                report: { ...space.report, enabled },
                              })
                            }
                          />
                          <SettingSwitch
                            title="보고서 도착 알림"
                            description="선호만 저장돼요. 보고서 알림 발송은 아직 준비 중이에요."
                            checked={space.report.notify}
                            onChange={(notify) =>
                              setSpace({
                                ...space,
                                report: { ...space.report, notify },
                              })
                            }
                          />
                          <div className="mt-6 max-w-sm">
                            <SettingsField label="리뷰 언어">
                              <select
                                className={inputClass}
                                value={space.report.language}
                                onChange={(e) =>
                                  setSpace({
                                    ...space,
                                    report: {
                                      ...space.report,
                                      language: e.target
                                        .value as SpaceSettings['report']['language'],
                                    },
                                  })
                                }
                              >
                                <option value="all">모든 언어</option>
                                <option value="ko">한국어</option>
                                <option value="en">영어</option>
                              </select>
                            </SettingsField>
                          </div>
                          <p className="mt-4 text-xs text-muted-foreground">
                            수신 설정을 저장합니다. 보고서 자동 생성은 분석
                            서비스 연결 후 제공됩니다.
                          </p>
                        </>
                      )}
                      {error && (
                        <p
                          role="alert"
                          className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800"
                        >
                          {error}
                        </p>
                      )}
                      {notice && (
                        <p role="status" className="mt-6 text-sm text-primary">
                          {notice}
                        </p>
                      )}
                      {canEdit && (
                        <div className="mt-8 flex justify-end gap-3 border-t border-border pt-5">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={cancel}
                          >
                            취소
                          </Button>
                          <Button type="submit">
                            {busy
                              ? '저장 중…'
                              : tab === '보안'
                                ? '비밀번호 변경'
                                : '변경 사항 저장'}
                          </Button>
                        </div>
                      )}
                    </fieldset>
                  </form>
                </AccountTabs>
                {spaceId && canEdit && tab === '일반' && (
                  <div className="mt-8 text-right">
                    <button
                      type="button"
                      disabled={busy}
                      className="text-xs text-muted-foreground underline-offset-4 hover:text-red-700 hover:underline"
                      onClick={() => {
                        setConfirmName('');
                        setDeleteError('');
                        setDeleteOpen(true);
                      }}
                    >
                      스페이스 삭제
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
      <WorkspaceDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!busy) setDeleteOpen(open);
        }}
        title="스페이스를 삭제할까요?"
      >
        <form
          method="post"
          className="mt-5 space-y-5"
          onSubmit={(e) => {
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
          }}
        >
          <p className="text-sm leading-6 text-muted-foreground">
            이 스페이스의 문서에 더 이상 접근할 수 없어요. 삭제하려면{' '}
            <strong className="break-words text-foreground">
              {savedSpace?.name}
            </strong>
            을 입력해 주세요.
          </p>
          <SettingsField label="스페이스 이름 확인">
            <input
              className={inputClass}
              disabled={busy}
              required
              maxLength={120}
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              autoComplete="off"
            />
          </SettingsField>
          {deleteError && (
            <p role="alert" className="text-sm text-red-700">
              {deleteError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <Button
              disabled={busy}
              variant="outline"
              type="button"
              onClick={() => setDeleteOpen(false)}
            >
              취소
            </Button>
            <Button
              disabled={busy || confirmName.trim() !== savedSpace?.name}
              type="submit"
            >
              {busy ? '삭제 중…' : '삭제하기'}
            </Button>
          </div>
        </form>
      </WorkspaceDialog>
    </section>
  );
}
