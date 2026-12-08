'use client';

import { Button } from '@/components/ui';
import { AccountTabs } from '@/features/account/components/AccountTabs';

import { inputClass } from '@/features/workspace/model/fields';
import { SettingsField, SettingSwitch, ProfileFields, SpaceFields, PasswordFields } from '@/features/account/components/SettingsFields';
import { type SpaceSettings } from '@/features/account/utils/settingsModel';
import type { ServerSettingsState } from '../hooks/useServerSettingsState';
export function SettingsFormPanel(model: ServerSettingsState) {
 const { account, spaceId, router, profile, setProfile, space, setSpace, passwords, setPasswords, tabs, tab, setTab, busy, error, setError, notice, setNotice, setDeleteOpen, setConfirmName, setDeleteError, canEdit, submit, cancel, loaded } = model;
 return (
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
 );
}
