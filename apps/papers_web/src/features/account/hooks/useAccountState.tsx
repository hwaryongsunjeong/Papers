'use client';

import { saveSpace } from "@/features/spaces/utils/spacePreview";

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { useRouter } from 'next/navigation';

import { useStored, subscribe } from '@/features/workspace/hooks/useStored';
import { readSpace, readSpaces, type Color } from '@/features/spaces/utils/spacePreview';

import { sampleName } from '@/features/home/__fixtures__/sample';

import { emptyPasswords, abbreviate } from '@/features/account/utils/AccountSupport';
export function useAccountState({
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
  
 const accountOnSubmit = (e: React.FormEvent<HTMLFormElement>) => {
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
                };
 return { space, initialTab, getLocalSpace, localPhoto, localName, localColor, profile, key, tabs, saved, persist, tab, T, pendingTab, setPendingTab, editedName, N, photo, setPhoto, job, setJob, description, setDescription, editedColor, setColor, editedNotices, S, editedLanguage, L, passwords, P, errors, E, confirm, C, msg, M, saveError, setSaveError, dialogOpen, setDialogOpen, formRef, router, name, color, abbreviation, currentPhoto, notices, language, profileDirty, generalDirty, reportDirty, dirty, switchTab, cancel, accountOnSubmit };
}
export type AccountState = ReturnType<typeof useAccountState>;
