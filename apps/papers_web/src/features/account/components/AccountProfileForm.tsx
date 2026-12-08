'use client';
import { marketingClassNames } from "@/features/marketing/components/marketingStyles";
import { catalogClassNames } from "@/features/catalog/components/catalogStyles";
import { managementClassNames } from "@/components/common/ManagementStyles";
import { homeClassNames } from "@/features/home/components/homeStyles";

import { WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import { LockKeyhole } from 'lucide-react';

import { Button, Switch } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import { colors } from '@/features/spaces/utils/spacePreview';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { Field } from '@/features/workspace/components/UI';

import { AccountReportPreferences } from './AccountReportPreferences';
import type { AccountState } from '../hooks/useAccountState';
export function AccountProfileForm(model: AccountState) {
 const { space, profile, saved, persist, tab, N, setPhoto, job, setJob, description, setDescription, setColor, passwords, P, errors, E, saveError, setSaveError, formRef, name, color, abbreviation, currentPhoto, dirty, cancel, accountOnSubmit } = model;
 return (
<form
                ref={formRef}
                key={tab}
                method="post"
                noValidate
                className={marketingClassNames(catalogClassNames(managementClassNames(homeClassNames('accountForm accountForm-' +
                  (tab === '프로필'
                    ? 'profile'
                    : tab === '일반'
                      ? 'general'
                      : 'other')))))}
                onSubmit={accountOnSubmit}
              >
                {(tab === '프로필' || tab === '일반') && (
                  <SpaceAvatarPicker
                    value={currentPhoto}
                    onChange={setPhoto}
                    fallback={
                      space ? (
                        <Initial name={name} color={colors[color]} />
                      ) : (
                        <UserAvatar name={name} size="editor" />
                      )
                    }
                    title={
                      space ? '부서 이미지 자르기' : '프로필 이미지 자르기'
                    }
                  />
                )}
                {tab === '일반' && (
                  <SpaceColorPicker
                    name={abbreviation || name}
                    color={color}
                    onChange={setColor}
                    showIcon={false}
                    disabled={!!currentPhoto}
                  />
                )}
                {tab === '프로필' || tab === '일반' ? (
                  <>
                    <Field name={profile ? '이름' : '부서 이름'}>
                      <input
                        name="account-name"
                        aria-label={profile ? '이름' : '부서 이름'}
                        required
                        value={name}
                        aria-invalid={Boolean(errors.name)}
                        onChange={(e) => {
                          N(e.target.value);
                          E({});
                        }}
                      />
                      {errors.name && (
                        <small className={marketingClassNames(catalogClassNames(managementClassNames("managementError")))}>{errors.name}</small>
                      )}
                    </Field>
                    {profile ? (
                      <>
                        <Field name="직함 · 직무">
                          <input
                            value={job ?? saved.job ?? ''}
                            onChange={(e) => setJob(e.target.value)}
                          />
                        </Field>
                        <div className={marketingClassNames(catalogClassNames(managementClassNames("accountEmail")))}>
                          <Field name="이메일">
                            <span className={marketingClassNames(catalogClassNames(managementClassNames("accountLockedInput")))}>
                              <LockKeyhole size={14} />
                              <input readOnly value="seungyeol@raongames.io" />
                            </span>
                          </Field>
                          <small>이메일은 가입 계정이라 바꿀 수 없어요.</small>
                        </div>
                      </>
                    ) : (
                      <>
                        <Field name="설명">
                          <textarea
                            value={description ?? saved.description ?? ''}
                            onChange={(e) => setDescription(e.target.value)}
                          />
                        </Field>
                        <Field name="소속 회사">
                          <input readOnly value="라온게임즈" />
                        </Field>
                      </>
                    )}
                  </>
                ) : tab === '보안' ? (
                  <>
                    <p className={marketingClassNames(catalogClassNames(managementClassNames("accountHelp")))}>
                      미리보기에서는 입력 규칙만 확인하며 실제 계정 비밀번호는
                      바뀌지 않아요.
                    </p>
                    {(['current', 'password', 'confirmation'] as const).map(
                      (field, i) => (
                        <Field
                          key={field}
                          name={
                            [
                              '현재 비밀번호',
                              '새 비밀번호',
                              '새 비밀번호 확인',
                            ][i]
                          }
                        >
                          <input
                            type="password"
                            name={field}
                            aria-label={
                              [
                                '현재 비밀번호',
                                '새 비밀번호',
                                '새 비밀번호 확인',
                              ][i]
                            }
                            value={passwords[field]}
                            autoComplete={
                              i ? 'new-password' : 'current-password'
                            }
                            aria-invalid={Boolean(errors[field])}
                            aria-describedby={
                              errors[field]
                                ? 'security-' + field + '-error'
                                : undefined
                            }
                            onChange={(e) => {
                              P({ ...passwords, [field]: e.target.value });
                              E({ ...errors, [field]: '' });
                            }}
                          />
                          {errors[field] && (
                            <small
                              id={'security-' + field + '-error'}
                              className={marketingClassNames(catalogClassNames(managementClassNames("managementError")))}
                            >
                              {errors[field]}
                            </small>
                          )}
                        </Field>
                      ),
                    )}
                  </>
                ) : tab === '알림' ? (
                  <div className={marketingClassNames(catalogClassNames(managementClassNames("accountSwitches")))}>
                    {['문서 상태 변경', '보고서 도착', '코멘트'].map(
                      (label, i) => (
                        <label key={label}>
                          <span>
                            <b>{label}</b>
                            <small>
                              {
                                [
                                  '내 문서의 검토와 확정 상태를 알려드려요.',
                                  '새 주간 보고서가 도착하면 알려드려요.',
                                  '내 문서에 새 코멘트가 달리면 알려드려요.',
                                ][i]
                              }
                            </small>
                          </span>
                          <Switch
                            aria-label={label}
                            checked={saved.notices[i]}
                            onCheckedChange={(checked) => {
                              if (
                                !persist((current) => ({
                                  ...current,
                                  notices: current.notices.map(
                                    (value, index) =>
                                      index === i ? checked : value,
                                  ),
                                }))
                              )
                                setSaveError(
                                  '알림 설정을 저장하지 못했어요. 다시 시도해 주세요.',
                                );
                              else setSaveError('');
                            }}
                          />
                        </label>
                      ),
                    )}
                  </div>
                ) : (
                  <AccountReportPreferences {...model} />
                )}
                {saveError && (
                  <p className={marketingClassNames(catalogClassNames(managementClassNames("managementError")))} role="alert">
                    {saveError}
                  </p>
                )}
                {tab !== '알림' && (
                  <WorkspaceActions><div className={marketingClassNames(catalogClassNames(managementClassNames("actions")))}>
                    <Button type="button" variant="outline" onClick={cancel}>
                      취소
                    </Button>
                    <Button type="submit" disabled={!dirty}>
                      {tab === '보안' ? '변경' : '저장'}
                    </Button>
                  </div></WorkspaceActions>
                )}
              </form>
);
}
