'use client';
import { AccountProfileForm } from './AccountProfileForm';
import { marketingClassNames } from '@/features/marketing/components/marketingStyles';

import { catalogClassNames } from '@/features/catalog/components/catalogStyles';

import { managementClassNames } from '@/components/common/ManagementStyles';

import { WorkspaceViewSubtitle } from '@/features/workspace/components/WorkspacePrimitives2';
import {
  WorkspaceProfileLayout,
  WorkspaceProfileCard,
  WorkspaceProfileSpace,
} from '@/features/workspace/components/WorkspacePeople';
import {
  WorkspacePanel,
  WorkspaceActions,
} from '@/features/workspace/components/WorkspacePrimitives';
import { writeRaw } from '@/store/preview-store';

import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';

import { deleteSpace } from '@/features/spaces/utils/spacePreview';

import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';

import { Workspace, Field } from '@/features/workspace/components/UI';
import { ProfileDetails } from '@/features/account/components/ProfileDetails';
import { AccountTabs } from '@/features/account/components/AccountTabs';

import { useAccountState } from '../hooks/useAccountState';

export function Account(props: Parameters<typeof useAccountState>[0]) {
  const model = useAccountState(props);
  const {
    space,
    profile,
    key,
    tabs,
    saved,
    tab,
    pendingTab,
    setPendingTab,
    photo,
    confirm,
    C,
    msg,
    dialogOpen,
    setDialogOpen,
    router,
    name,
    dirty,
    switchTab,
  } = model;
  return (
    <Workspace space={space} title={profile ? '마이페이지' : '부서 설정'}>
      <WorkspaceViewSubtitle>
        <p className={managementClassNames('viewSubtitle')}>
          {profile
            ? '내 계정과 알림을 관리해요'
            : name + ' 부서의 이름과 보고서 자동화를 관리해요'}
        </p>
      </WorkspaceViewSubtitle>
      <WorkspaceProfileLayout>
        <div
          className={managementClassNames(
            profile
              ? 'profileLayout accountLayout'
              : 'accountLayout spaceSettingsLayout',
          )}
        >
          {profile && (
            <WorkspaceProfileCard>
              <aside
                className={managementClassNames(
                  'profileCard accountProfileCard',
                )}
              >
                <UserAvatar
                  name={name}
                  size="portrait"
                  photo={photo ?? saved.photo}
                />
                <h2>{name}</h2>
                <small>seungyeol@raongames.io</small>
                <span
                  className={managementClassNames('memberRoleBadge')}
                  data-role="임원"
                >
                  임원
                </span>
                <hr />
                <b className={managementClassNames('accountAsideLabel')}>
                  회사
                </b>
                <p className={managementClassNames('profileCompany')}>
                  <Initial name="라온" color="var(--pb-brand)" small />
                  <strong>라온게임즈</strong>
                </p>
                <b className={managementClassNames('accountAsideLabel')}>
                  소속 부서
                </b>
                {['테트리스RPG', '블록퍼즐 모바일', '몬스터 디펜스'].map(
                  (n, i) => (
                    <WorkspaceProfileSpace key={n}>
                      <p
                        className={managementClassNames('profileSpace')}
                        key={n}
                      >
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
                      </p>
                    </WorkspaceProfileSpace>
                  ),
                )}
              </aside>
            </WorkspaceProfileCard>
          )}
          <div className={managementClassNames('accountContent')}>
            <AccountTabs
              items={tabs}
              value={tab}
              onChange={(next) => {
                if (next === tab) return;
                if (dirty) setPendingTab(next);
                else switchTab(next);
              }}
            >
              <WorkspacePanel>
                <section
                  className={managementClassNames('panel accountPanel')}
                  style={{ maxWidth: profile ? undefined : 880 }}
                >
                  <h2>{tab}</h2>
                  <AccountProfileForm {...model} />
                  {tab === '일반' && (
                    <button
                      type="button"
                      className={managementClassNames('accountDeleteLink')}
                      onClick={() => {
                        C('');
                        setDialogOpen(true);
                      }}
                    >
                      부서 삭제
                    </button>
                  )}
                </section>
              </WorkspacePanel>
            </AccountTabs>
          </div>
        </div>
      </WorkspaceProfileLayout>
      {profile && <ProfileDetails />}
      {msg && (
        <p role="status" className={managementClassNames('managementToast')}>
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
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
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
          </div>
        </WorkspaceActions>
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
        <WorkspaceActions>
          <div
            className={marketingClassNames(
              catalogClassNames(managementClassNames('actions')),
            )}
          >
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
          </div>
        </WorkspaceActions>
      </WorkspaceDialog>
    </Workspace>
  );
}
