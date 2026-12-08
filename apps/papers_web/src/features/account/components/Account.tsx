'use client';
import { homeClassNames } from "@/features/home/components/homeStyles";

import { WorkspaceViewSubtitle } from '@/features/workspace/components/WorkspacePrimitives2';
import { WorkspaceProfileLayout, WorkspaceProfileCard, WorkspaceProfileSpace } from '@/features/workspace/components/WorkspacePeople';
import { WorkspacePanel, WorkspaceActions } from '@/features/workspace/components/WorkspacePrimitives';

import { writeRaw } from '@/store/preview-store';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, LockKeyhole } from 'lucide-react';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { Button, Switch } from '@/components/ui';
import { UserAvatar } from '@/components/common/UserAvatar';
import { useStored, subscribe } from '@/features/workspace/model/useStored';
import {
  colors,
  readSpace,
  readSpaces,
  saveSpace,
  deleteSpace,
  type Color,
} from '@/features/spaces/model/spacePreview';
import { SpaceAvatarPicker } from '@/components/common/SpaceAvatarPicker';
import { SpaceColorPicker } from '@/features/spaces/components/SpaceColorPicker';
import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { sampleName } from '@/features/home/__fixtures__/sample';
import { Workspace, Field } from '@/features/workspace/components/UI';
import { ProfileDetails } from '@/features/account/components/ProfileDetails';
import { AccountTabs } from '@/features/account/components/AccountTabs';
import '@/styles/management.css';

const emptyPasswords = { current: '', password: '', confirmation: '' };
const abbreviate = (name: string) =>
  Array.from(name.trim()).slice(0, 2).join('');
export function Account({
  space,
  initialTab,
}: {
  space?: string;
  initialTab?: string;
}) {
  const getLocalSpace = () =>
    space === 'local'
      ? readSpace()
      : readSpaces().find((item) => item.id === space);
  const localPhoto = useSyncExternalStore(
    subscribe,
    () => getLocalSpace()?.avatar ?? '',
    () => '',
  );
  const localName = useSyncExternalStore(
    subscribe,
    () => getLocalSpace()?.name ?? null,
    () => null,
  );
  const localColor = useSyncExternalStore(
    subscribe,
    () => getLocalSpace()?.color ?? null,
    () => null,
  );
  const profile = !space,
    key = profile ? 'profile' : space + '/settings';
  const tabs = profile
    ? ['프로필', '보안', '알림']
    : ['일반', '유저 반응 보고서'];
  const [saved, persist] = useStored(key, {
    name: profile ? '이승열' : localName || sampleName(space || ''),
    game: localName || sampleName(space || 'demo'),
    abbreviation: abbreviate(localName || sampleName(space || 'demo')),
    photo: profile ? '' : localPhoto,
    job: '대표 · PD',
    description: `퍼즐 RPG ‘${localName || sampleName(space || 'demo')}’ 라이브 운영 팀의 보고서 공간이에요.`,
    color: '차콜' as Color,
    notices: [true, true, true],
    language: '전체',
  });
  const [tab, T] = useState(
      profile && initialTab === 'notifications'
        ? '알림'
        : profile && initialTab === 'security'
          ? '보안'
          : tabs[0],
    ),
    [pendingTab, setPendingTab] = useState('');
  const [editedName, N] = useState<string | null>(null),
    [photo, setPhoto] = useState<string | null>(null),
    [job, setJob] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null),
    [editedColor, setColor] = useState<Color | null>(null);
  const [editedNotices, S] = useState<boolean[] | null>(null),
    [editedLanguage, L] = useState<string | null>(null);
  const [passwords, P] = useState(emptyPasswords),
    [errors, E] = useState<Record<string, string>>({});
  const [confirm, C] = useState(''),
    [msg, M] = useState(''),
    [saveError, setSaveError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null),
    router = useRouter();
  const name = editedName ?? localName ?? saved.name,
    color = editedColor ?? localColor ?? saved.color ?? '차콜';
  const abbreviation = abbreviate(name);
  const currentPhoto =
    photo ?? (space ? localPhoto || saved.photo : saved.photo);
  const notices = editedNotices ?? saved.notices,
    language = editedLanguage ?? saved.language ?? '전체';
  const profileDirty =
    name !== saved.name ||
    (photo ?? saved.photo) !== saved.photo ||
    (job ?? saved.job) !== saved.job;
  const generalDirty =
    name !== (localName ?? saved.name) ||
    color !== (localColor ?? saved.color) ||
    currentPhoto !== (localPhoto || saved.photo) ||
    (description ?? saved.description) !== saved.description;
  const reportDirty =
    notices.some((value, i) => value !== saved.notices[i]) ||
    language !== (saved.language ?? '전체');
  const dirty =
    tab === '프로필'
      ? profileDirty
      : tab === '일반'
        ? generalDirty
        : tab === '보안'
          ? Object.values(passwords).some(Boolean)
          : tab === '유저 반응 보고서' && reportDirty;
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => M(''), 2500);
    return () => clearTimeout(timer);
  }, [msg]);
  useEffect(() => {
    if (!space || tab !== '일반') return;
    window.dispatchEvent(
      new CustomEvent('pb-space-appearance-preview', {
        detail: { spaceId: space, color, abbreviation, photo: currentPhoto },
      }),
    );
    return () => {
      window.dispatchEvent(
        new CustomEvent('pb-space-appearance-preview', { detail: null }),
      );
    };
  }, [space, tab, color, abbreviation, currentPhoto]);
  const switchTab = (next: string) => {
    T(next);
    setSaveError('');
    M('');
    E({});
  };
  const cancel = () => {
    if (tab === '프로필') {
      N(null);
      setJob(null);
      setPhoto(null);
    } else if (tab === '일반') {
      N(null);
      setPhoto(null);
      setDescription(null);
      setColor(null);
    } else if (tab === '보안') P(emptyPasswords);
    else if (tab === '유저 반응 보고서') {
      S(null);
      L(null);
    }
    E({});
    setSaveError('');
    M('');
  };
  return (
    <Workspace space={space} title={profile ? '마이페이지' : '부서 설정'}>
      <WorkspaceViewSubtitle><p className="viewSubtitle">
        {profile
          ? '내 계정과 알림을 관리해요'
          : name + ' 부서의 이름과 보고서 자동화를 관리해요'}
      </p></WorkspaceViewSubtitle>
      <WorkspaceProfileLayout><div
        className={
          profile
            ? 'profileLayout accountLayout'
            : 'accountLayout spaceSettingsLayout'
        }
      >
        {profile && (
          <WorkspaceProfileCard><aside className="profileCard accountProfileCard">
            <UserAvatar
              name={name}
              size="portrait"
              photo={photo ?? saved.photo}
            />
            <h2>{name}</h2>
            <small>seungyeol@raongames.io</small>
            <span className="memberRoleBadge" data-role="임원">
              임원
            </span>
            <hr />
            <b className="accountAsideLabel">회사</b>
            <p className="profileCompany">
              <Initial name="라온" color="var(--pb-brand)" small />
              <strong>라온게임즈</strong>
            </p>
            <b className="accountAsideLabel">소속 부서</b>
            {['테트리스RPG', '블록퍼즐 모바일', '몬스터 디펜스'].map((n, i) => (
              <WorkspaceProfileSpace key={n}><p className="profileSpace" key={n}>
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
        <div className="accountContent">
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
              className="panel accountPanel"
              style={{ maxWidth: profile ? undefined : 880 }}
            >
              <h2>{tab}</h2>
              <form
                ref={formRef}
                key={tab}
                method="post"
                noValidate
                className={homeClassNames('accountForm accountForm-' +
                  (tab === '프로필'
                    ? 'profile'
                    : tab === '일반'
                      ? 'general'
                      : 'other'))}
                onSubmit={(e) => {
                  e.preventDefault();
                  setSaveError('');
                  if (tab === '보안') {
                    const next: Record<string, string> = {};
                    if (!passwords.current)
                      next.current = '현재 비밀번호를 입력해 주세요.';
                    if (
                      passwords.password.length < 8 ||
                      !/[A-Za-z]/.test(passwords.password) ||
                      !/\d/.test(passwords.password)
                    )
                      next.password =
                        '영문과 숫자를 포함해 8자 이상 입력해 주세요.';
                    if (
                      passwords.confirmation !== passwords.password ||
                      !passwords.confirmation
                    )
                      next.confirmation = '새 비밀번호가 일치하지 않아요.';
                    E(next);
                    const first = Object.keys(next)[0];
                    if (first) {
                      e.currentTarget
                        .querySelector<HTMLInputElement>(
                          '[name="' + first + '"]',
                        )
                        ?.focus();
                      return;
                    }
                    P(emptyPasswords);
                    M(
                      '변경 입력을 확인했어요. 미리보기에서는 실제 비밀번호가 변경되지 않아요.',
                    );
                    return;
                  }
                  if ((tab === '프로필' || tab === '일반') && !name.trim()) {
                    E({ name: '이름을 입력해 주세요.' });
                    e.currentTarget
                      .querySelector<HTMLInputElement>('[name="account-name"]')
                      ?.focus();
                    return;
                  }
                  const changes =
                    tab === '프로필'
                      ? {
                          name: name.trim(),
                          photo: photo ?? saved.photo,
                          job: job ?? saved.job,
                        }
                      : tab === '일반'
                        ? {
                            name: name.trim(),
                            abbreviation,
                            color,
                            photo: currentPhoto,
                            description: description ?? saved.description,
                          }
                        : { notices, language };
                  try {
                    const local = tab === '일반' && getLocalSpace();
                    if (local)
                      saveSpace({
                        ...local,
                        name: name.trim(),
                        color,
                        avatar: currentPhoto,
                      });
                    if (!persist((current) => ({ ...current, ...changes }))) {
                      if (local) saveSpace(local);
                      setSaveError('저장하지 못했어요. 다시 시도해 주세요.');
                      return;
                    }
                  } catch {
                    setSaveError('저장하지 못했어요. 다시 시도해 주세요.');
                    return;
                  }
                  if (tab === '프로필') {
                    N(null);
                    setPhoto(null);
                    setJob(null);
                  } else if (tab === '일반') {
                    N(null);
                    setPhoto(null);
                    setColor(null);
                    setDescription(null);
                  } else {
                    S(null);
                    L(null);
                  }
                  M('저장했어요.');
                }}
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
                        <small className="managementError">{errors.name}</small>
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
                        <div className="accountEmail">
                          <Field name="이메일">
                            <span className="accountLockedInput">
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
                    <p className="accountHelp">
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
                              className="managementError"
                            >
                              {errors[field]}
                            </small>
                          )}
                        </Field>
                      ),
                    )}
                  </>
                ) : tab === '알림' ? (
                  <div className="accountSwitches">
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
                  <div className="accountReportSettings">
                    <div className="accountSwitches">
                      <label>
                        <span>
                          <b>보고서 자동 생성</b>
                          <small>
                            매주 금요일 18:00에 유저 반응 보고서를 만들어요.
                          </small>
                        </span>
                        <Switch
                          aria-label="보고서 자동 생성"
                          checked={notices[0]}
                          onCheckedChange={(checked) =>
                            S(notices.map((v, i) => (i === 0 ? checked : v)))
                          }
                        />
                      </label>
                    </div>
                    <fieldset
                      disabled={!notices[0]}
                      className="accountReportChildren"
                    >
                      <legend className="sr-only">
                        보고서 자동화 세부 설정
                      </legend>
                      <b>리뷰 언어</b>
                      <div
                        className="accountLanguage"
                        role="radiogroup"
                        aria-label="리뷰 언어"
                      >
                        {['전체', '한국어', '영어'].map((value) => (
                          <label key={value}>
                            <input
                              type="radio"
                              name="language"
                              checked={language === value}
                              value={value}
                              onChange={() => L(value)}
                            />
                            {value}
                          </label>
                        ))}
                      </div>
                      <div className="accountSwitches">
                        {['팀장에게 전달', '신규 구성원 열람'].map(
                          (label, i) => (
                            <label key={label}>
                              <span>{label}</span>
                              <Switch
                                aria-label={label}
                                disabled={!notices[0]}
                                checked={notices[i + 1]}
                                onCheckedChange={(checked) =>
                                  S(
                                    notices.map((v, j) =>
                                      j === i + 1 ? checked : v,
                                    ),
                                  )
                                }
                              />
                            </label>
                          ),
                        )}
                      </div>
                    </fieldset>
                    <h3>생성 이력</h3>
                    <div className="accountReportHistory">
                      {[4, 3, 2].map((week) => (
                        <Link
                          key={week}
                          href={
                            '/spaces/' +
                            encodeURIComponent(space || 'demo') +
                            '/reports/week' +
                            week
                          }
                        >
                          <span>11월 {week}주 유저 반응 보고서</span>
                          <small>생성 완료</small>
                          <ChevronRight size={16} />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
                {saveError && (
                  <p className="managementError" role="alert">
                    {saveError}
                  </p>
                )}
                {tab !== '알림' && (
                  <WorkspaceActions><div className="actions">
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
                  className="accountDeleteLink"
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
        <p role="status" className="managementToast">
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
        <WorkspaceActions><div className="actions">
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
        <WorkspaceActions><div className="actions">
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
