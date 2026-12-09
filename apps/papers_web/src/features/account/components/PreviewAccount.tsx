'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ShieldCheck, Bell, Check, ArrowUpRight } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { ProfileEditForm } from './ProfileEditForm';
import { ProfileIdentitySummary } from './ProfileIdentitySummary';
import { useStored } from '@/features/workspace/hooks/useStored';
import { usePreviewIdentity } from '@/features/department/hooks/usePreviewIdentity';
export function PreviewAccount({ settings }: { settings: boolean }) {
  const { identity } = usePreviewIdentity();
  const fallbackName =
    identity.role === 'CEO'
      ? '대표'
      : identity.role === 'LEAD'
        ? '김민서'
        : '이서준';
  const [profile, save] = useStored(
    `v8-profile-${identity.role}-${identity.department}`,
    { name: fallbackName, email: '', bio: '' },
  );
  const [notice, setNotice] = useState('');
  const [preferences, setPreferences] = useStored('v8-account-preferences', {
    comments: true,
    review: true,
    summary: false,
  });
  const [section, setSection] = useState<'security' | 'notifications'>(
    'security',
  );
  return (
    <section
      data-workspace
      className="w-full min-h-[calc(100dvh-96px)] space-y-7"
    >
      <header>
        <p className="text-[10px] tracking-[.15em] text-muted-foreground">
          MY WORKSPACE
        </p>
        <h1 className="m-0 pt-1 text-[28px] font-semibold tracking-tight">
          {settings ? '계정 설정' : '내 프로필'}
        </h1>
        <p className="pt-2 text-[12px] text-muted-foreground">
          {settings
            ? '로그인 보안과 알림 설정을 확인하세요.'
            : '함께 일하는 동료에게 보여줄 내 정보를 정리하세요.'}
        </p>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[320px_minmax(0,1fr)] min-[1700px]:grid-cols-[360px_minmax(0,1fr)]">
        <ProfileIdentitySummary
          profile={profile}
          identity={identity}
          settings={settings}
        />
        <div className="max-w-[900px] space-y-5">
          {!settings ? (
            <ProfileEditForm
              profile={profile}
              onSave={save}
              onNotice={setNotice}
            />
          ) : (
            <>
              <div
                className="flex gap-2"
                role="tablist"
                aria-label="계정 설정 탭"
              >
                {(['security', 'notifications'] as const).map((t) => (
                  <Button
                    key={t}
                    role="tab"
                    aria-selected={section === t}
                    variant={section === t ? 'default' : 'outline'}
                    onClick={() => {
                      setSection(t);
                      setNotice('');
                    }}
                  >
                    {t === 'security' ? (
                      <ShieldCheck size={16} />
                    ) : (
                      <Bell size={16} />
                    )}{' '}
                    {t === 'security' ? '보안' : '알림'}
                  </Button>
                ))}
              </div>
              {section === 'security' ? (
                <form
                  className="rounded-xl bg-[#f8f9fb] p-6 md:p-8"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    const password = String(data.get('next'));
                    if (
                      password.length < 8 ||
                      !/[a-zA-Z]/.test(password) ||
                      !/[0-9]/.test(password) ||
                      !/[^a-zA-Z0-9]/.test(password)
                    ) {
                      setNotice(
                        '비밀번호는 8자 이상이며 영문·숫자·특수문자를 모두 포함해야 해요.',
                      );
                      return;
                    }
                    if (
                      password !== data.get('confirm') ||
                      password === data.get('current')
                    ) {
                      setNotice(
                        '새 비밀번호는 현재 비밀번호와 달라야 하고 확인 값이 같아야 해요.',
                      );
                      return;
                    }
                    e.currentTarget.reset();
                    setNotice(
                      '입력 조건을 확인했어요. 프리뷰에서는 실제 비밀번호를 변경하지 않아요.',
                    );
                  }}
                >
                  <h2 className="m-0 text-base font-semibold">비밀번호 변경</h2>
                  <p className="pt-2 text-xs leading-5 text-muted-foreground">
                    화면 프리뷰입니다. 실제 로그인 계정은 서버 연결 후 변경할 수
                    있어요.
                  </p>
                  <div className="mt-5 space-y-4">
                    {[
                      ['current', '현재 비밀번호'],
                      ['next', '새 비밀번호'],
                      ['confirm', '새 비밀번호 확인'],
                    ].map(([key, label]) => (
                      <label
                        key={key}
                        className="grid gap-2 text-[12px] text-muted-foreground"
                      >
                        {label}
                        <Input
                          className="h-10 border-0 bg-white text-[13px] text-foreground shadow-none"
                          type="password"
                          name={key}
                          required
                          autoComplete={
                            key === 'current'
                              ? 'current-password'
                              : 'new-password'
                          }
                        />
                      </label>
                    ))}
                    <p className="text-xs text-muted-foreground">
                      8자 이상 · 영문, 숫자, 특수문자 포함
                    </p>
                    <div className="flex justify-end">
                      <Button type="submit">변경</Button>
                    </div>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl bg-[#f8f9fb] p-6 md:p-8">
                  <h2 className="m-0 text-base font-semibold">
                    받고 싶은 알림
                  </h2>
                  <p className="pt-2 text-xs text-muted-foreground">
                    선택은 프리뷰에 저장됩니다. 실제 알림 발송 연동은 준비
                    중이에요.
                  </p>
                  {(
                    [
                      [
                        'comments',
                        '코멘트와 답글',
                        '참여한 문서에 새 대화가 생겼을 때',
                      ],
                      [
                        'review',
                        '검토 결과',
                        '문서가 확정되거나 반려되었을 때',
                      ],
                      ['summary', '업무 요약', '내 문서의 주요 변경 사항'],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-4 border-b border-border py-5 last:border-0"
                    >
                      <span>
                        <strong className="block text-sm font-medium">
                          {title}
                        </strong>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {desc}
                        </span>
                      </span>
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={preferences[key]}
                        onChange={(e) =>
                          setNotice(
                            setPreferences({
                              ...preferences,
                              [key]: e.target.checked,
                            })
                              ? '알림 설정을 저장했어요.'
                              : '저장하지 못했어요.',
                          )
                        }
                      />
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          {!settings && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Link
                href="/calendar"
                className="flex items-center justify-between rounded-xl bg-[#eef3f1] p-5 text-foreground"
              >
                <div>
                  <strong className="block text-[13px] font-medium">
                    개인 일정
                  </strong>
                  <span className="mt-1.5 block text-[11px] text-muted-foreground">
                    오늘의 일정과 다음 약속 확인
                  </span>
                </div>
                <ArrowUpRight size={17} />
              </Link>
              <Link
                href="/account/settings"
                className="flex items-center justify-between rounded-xl bg-[#f4f1f6] p-5 text-foreground"
              >
                <div>
                  <strong className="block text-[13px] font-medium">
                    보안과 알림
                  </strong>
                  <span className="mt-1.5 block text-[11px] text-muted-foreground">
                    비밀번호와 업무 알림 관리
                  </span>
                </div>
                <ArrowUpRight size={17} />
              </Link>
            </div>
          )}
          {notice && (
            <p
              role="status"
              className="flex items-center gap-2 rounded-xl bg-muted px-4 py-3 text-sm"
            >
              <Check size={16} />
              {notice}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
