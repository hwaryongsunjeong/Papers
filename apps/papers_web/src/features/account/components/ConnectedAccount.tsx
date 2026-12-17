'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AuthSession } from '@papers/schemas';
import { ShieldCheck, Bell } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui';
import { PageTitle } from '@/components/common/PageTitle';
import { ChangePassword } from '@/features/auth/components/ChangePassword';
import { ProfileIdentitySummary } from './ProfileIdentitySummary';
import { ProfileV2 } from './ProfileV2';
import { NotificationPreferencesV2 } from './NotificationPreferencesV2';
import { profileKey, readProfileV2 } from '../api/profile-v2';

export function ConnectedAccount({
  session,
  settings,
}: {
  session: AuthSession;
  settings: boolean;
}) {
  const [section, setSection] = useState('security');
  const profile = useQuery({
    queryKey: profileKey(session.user.id),
    queryFn: ({ signal }) => readProfileV2(signal),
  });
  return (
    <section
      data-workspace
      className="w-full max-w-[1080px] self-center space-y-6 py-2"
    >
      <header>
        <p className="text-xs text-muted-foreground">내 정보</p>
        <PageTitle className="m-0 pt-1 text-3xl font-semibold tracking-tight">
          {settings ? '계정 설정' : '내 프로필'}
        </PageTitle>
        <p className="pt-2 text-xs text-muted-foreground">
          {settings
            ? '로그인 보안과 알림 설정을 확인하세요.'
            : '함께 일하는 동료에게 보여줄 내 정보를 정리하세요.'}
        </p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <ProfileIdentitySummary
          profile={{
            name: profile.data?.display_name ?? session.user.name,
            email: profile.data?.contact_email ?? '',
            bio: profile.data?.intro ?? '',
          }}
          identity={{
            role: session.user.role,
            department: session.user.department_key,
          }}
          settings={settings}
        />
        <div className="min-w-0 space-y-5">
          {!settings ? (
            <ProfileV2 session={session} />
          ) : (
            <>
              <Tabs value={section} onValueChange={setSection}>
                <TabsList aria-label="계정 설정 탭">
                  <TabsTrigger value="security" aria-controls={undefined}>
                    <ShieldCheck size={16} />
                    보안
                  </TabsTrigger>
                  <TabsTrigger value="notifications" aria-controls={undefined}>
                    <Bell size={16} />
                    알림
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              {section === 'security' ? (
                <ChangePassword embedded />
              ) : (
                <NotificationPreferencesV2 session={session} />
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
