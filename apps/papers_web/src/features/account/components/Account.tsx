'use client';
import { catalogClassNames } from "@/features/catalog/components/catalogStyles";

import { managementClassNames } from "@/components/common/ManagementStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";
import { WorkspaceViewSubtitle } from '@/features/workspace/components/WorkspacePrimitives2';
import { WorkspaceProfileLayout, WorkspaceProfileCard, WorkspaceProfileSpace } from '@/features/workspace/components/WorkspacePeople';
import { WorkspacePanel, WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';
import { writeRaw } from '@/store/preview-store';

import { LockKeyhole } from 'lucide-react';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button, Switch } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';

import { colors, deleteSpace } from '@/features/spaces/utils/spacePreview';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';

import { Workspace, Field } from '@/features/workspace/components/UI';
import { ProfileDetails } from '@/features/account/components/ProfileDetails';
import { AccountTabs } from '@/features/account/components/AccountTabs';

import { useAccountState } from '../hooks/useAccountState';
import { AccountAccountReportSettings } from './AccountAccountReportSettings';
export function Account(props: Parameters<typeof useAccountState>[0]) {
 const model = useAccountState(props);
 const { space, profile, key, tabs, saved, persist, tab, pendingTab, setPendingTab, N, photo, setPhoto, job, setJob, description, setDescription, setColor, passwords, P, errors, E, confirm, C, msg, saveError, setSaveError, dialogOpen, setDialogOpen, formRef, router, name, color, abbreviation, currentPhoto, dirty, switchTab, cancel, accountOnSubmit } = model;
 return (
    <Workspace space={space} title={profile ? '마이페이지' : '부서 설정'}>
      <WorkspaceViewSubtitle><p className={catalogClassNames(managementClassNames("viewSubtitle"))}>
        {profile
          ? '내 계정과 알림을 관리해요'
          : name + ' 부서의 이름과 보고서 자동화를 관리해요'}
      </p></WorkspaceViewSubtitle>
      <WorkspaceProfileLayout><div
        className={catalogClassNames(managementClassNames(profile
            ? 'profileLayout accountLayout'
            : 'accountLayout spaceSettingsLayout'))}
      >
        {profile && (
          <WorkspaceProfileCard><aside className={catalogClassNames(managementClassNames("profileCard accountProfileCard"))}>
            <UserAvatar
              name={name}
              size="portrait"
              photo={photo ?? saved.photo}
            />
            <h2>{name}</h2>
            <small>seungyeol@raongames.io</small>
            <span className={catalogClassNames(managementClassNames("memberRoleBadge"))} data-role="임원">
              임원
            </span>
            <hr />
            <b className={catalogClassNames(managementClassNames("accountAsideLabel"))}>회사</b>
            <p className={catalogClassNames(managementClassNames("profileCompany"))}>
              <Initial name="라온" color="var(--pb-brand)" small />
              <strong>라온게임즈</strong>
            </p>
            <b className={catalogClassNames(managementClassNames("accountAsideLabel"))}>소속 부서</b>
            {['테트리스RPG', '블록퍼즐 모바일', '몬스터 디펜스'].map((n, i) => (
              <WorkspaceProfileSpace key={n}><p className={catalogClassNames(managementClassNames("profileSpace"))} key={n}>
                <Initial
                  name={n}
                  color={
                    [
                      'var(--pb-text-secondary)',
                      'var(--pb-avatar-jeong)',
                      'var(--pb-avatar-kim)',
                    ][i]
                  }
                  small
                />
                <strong>{n}</strong>
                <small>{i === 2 ? '팀장' : '임원'}</small>
              </p></WorkspaceProfileSpace>
            ))}
          </aside></WorkspaceProfileCard>
        )}
        <div className={catalogClassNames(managementClassNames("accountContent"))}>
          <AccountTabs
            items={tabs}
            value={tab}
            onChange={(next) => {
              if (next === tab) return;
              if (dirty) setPendingTab(next);
              else switchTab(next);
            }}
          >
            <WorkspacePanel><section
              className={catalogClassNames(managementClassNames("panel accountPanel"))}
              style={{ maxWidth: profile ? undefined : 880 }}
            >
              <h2>{tab}</h2>
              <form
                ref={formRef}
                key={tab}
                method="post"
                noValidate
                className={catalogClassNames(managementClassNames(homeClassNames('accountForm accountForm-' +
                  (tab === '프로필'
                    ? 'profile'
                    : tab === '일반'
                      ? 'general'
                      : 'other'))))}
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
                        <small className={catalogClassNames(managementClassNames("managementError"))}>{errors.name}</small>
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
                        <div className={catalogClassNames(managementClassNames("accountEmail"))}>
                          <Field name="이메일">
                            <span className={catalogClassNames(managementClassNames("accountLockedInput"))}>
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
                    <p className={catalogClassNames(managementClassNames("accountHelp"))}>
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
                              className={catalogClassNames(managementClassNames("managementError"))}
                            >
                              {errors[field]}
                            </small>
                          )}
                        </Field>
                      ),
                    )}
                  </>
                ) : tab === '알림' ? (
                  <div className={catalogClassNames(managementClassNames("accountSwitches"))}>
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
                  <AccountAccountReportSettings {...model} />
                )}
                {saveError && (
                  <p className={catalogClassNames(managementClassNames("managementError"))} role="alert">
                    {saveError}
                  </p>
                )}
                {tab !== '알림' && (
                  <WorkspaceActions><div className={catalogClassNames(managementClassNames("actions"))}>
                    <Button type="button" variant="outline" onClick={cancel}>
                      취소
                    </Button>
                    <Button type="submit" disabled={!dirty}>
                      {tab === '보안' ? '변경' : '저장'}
                    </Button>
                  </div></WorkspaceActions>
                )}
              </form>
              {tab === '일반' && (
                <button
                  type="button"
                  className={catalogClassNames(managementClassNames("accountDeleteLink"))}
                  onClick={() => {
                    C('');
                    setDialogOpen(true);
                  }}
                >
                  부서 삭제
                </button>
              )}
            </section></WorkspacePanel>
          </AccountTabs>
        </div>
      </div></WorkspaceProfileLayout>
      {profile && <ProfileDetails />}
      {msg && (
        <p role="status" className={catalogClassNames(managementClassNames("managementToast"))}>
          {msg}
        </p>
      )}
      <WorkspaceDialog
        title="저장하지 않은 변경사항"
        open={Boolean(pendingTab)}
        onOpenChange={(open) => !open && setPendingTab('')}
      >
        <p>
          변경사항이 아직 저장되지 않았어요. 입력을 유지한 채 다른 탭으로
          이동할까요?
        </p>
        <WorkspaceActions><div className={catalogClassNames(managementClassNames("actions"))}>
          <Button variant="outline" onClick={() => setPendingTab('')}>
            계속 편집
          </Button>
          <Button
            onClick={() => {
              switchTab(pendingTab);
              setPendingTab('');
            }}
          >
            이동
          </Button>
        </div></WorkspaceActions>
      </WorkspaceDialog>
      <WorkspaceDialog
        title="부서 삭제"
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      >
        <p>삭제를 확인하려면 부서 이름을 정확히 입력해 주세요.</p>
        <Field name={'확인하려면 ' + name + ' 입력'}>
          <input value={confirm} onChange={(e) => C(e.target.value)} />
        </Field>
        <WorkspaceActions><div className={catalogClassNames(managementClassNames("actions"))}>
          <Button variant="outline" onClick={() => setDialogOpen(false)}>
            취소
          </Button>
          <Button
            variant="outline"
            disabled={!name || confirm !== name}
            onClick={() => {
              // 실패하면 스토어의 saveFailed가 저장 실패 안내를 띄운다.
              if (!writeRaw('pb-ui-' + key, null)) return;
              if (space === 'local') deleteSpace();
              setDialogOpen(false);
              router.push('/');
            }}
          >
            삭제
          </Button>
        </div></WorkspaceActions>
      </WorkspaceDialog>
    </Workspace>
  );
}
