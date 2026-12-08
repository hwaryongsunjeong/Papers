'use client';
import { SkeletonState } from '@/components/common/LoadingState';
import { logout as requestLogout } from '@/features/auth/api/logout';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ShieldCheck, Mail } from 'lucide-react';
import { useSession } from '@/features/auth/api/session';

import { useApiMutation } from '@/lib/api/use-api-mutation';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { AuthBrand } from '@/features/auth/components/AuthControls';
import { Button } from '@/components/ui';
import {
  inviteOptions,
  claimAdministratorInvitation,
} from '../api/invitations';
import { CompanyEmpty, CompanyError, roundIcon } from './CompanyUi';

export function AdminInviteAccept() {
  const { token } = useParams<{ token: string }>(),
    session = useSession(),
    router = useRouter();
  const query = useQuery(inviteOptions(token));
  const invite = query.data,
    user = session.account?.user,
    matching = !!user && user.email === invite?.email,
    param = encodeURIComponent(token);
  const claimed = useRef(false);
  // A matching signed-in account moves on to the invitation on its home.
  const claim = useApiMutation({
    mutationFn: (_: void, csrf) =>
      claimAdministratorInvitation(token, {}, csrf),
    errorToast: false,
    onSuccess: () => router.replace('/'),
  });
  const logout = useApiMutation({
    mutationFn: async (_: void, csrf) => {
      await requestLogout(csrf);
      await session.refresh();
    },
    errorToast: false,
  });
  const busy = logout.isPending;
  const error = (logout.error ?? claim.error)?.message;
  const ready = matching && invite?.state === 'pending';
  const { mutate: claimInvite, reset: resetClaim } = claim;
  useEffect(() => {
    if (!ready || claimed.current) return;
    claimed.current = true;
    void Promise.resolve().then(() => claimInvite());
  }, [ready, claimInvite]);

  return (
    <Layout>
      <Panel>
        <h2>
          회사를 함께
          <br />
          운영할 당신을 초대해요.
        </h2>
        <p>초대를 수락하면 팀과 스페이스를 관리할 수 있어요.</p>
      </Panel>
      <Right>
        <section className="m-auto grid w-full max-w-[420px] gap-[22px]">
          <AuthBrand />
          <span className={roundIcon()}>
            <ShieldCheck size={25} />
          </span>
          <h1 className="text-[28px] leading-[1.4] font-[750] tracking-[-0.7px] [overflow-wrap:anywhere]">
            {invite?.company ?? '회사'}
            <br />
            관리자 초대
          </h1>
          {query.isPending ? (
            <SkeletonState compact />
          ) : query.error ? (
            <p role="alert">{query.error.message}</p>
          ) : (
            invite && (
              <>
                <p className="flex items-center gap-2 text-[13px] text-[#74717e] [overflow-wrap:anywhere]">
                  <Mail size={16} />
                  {invite.email}
                </p>
                {invite.state !== 'pending' ? (
                  <CompanyEmpty>
                    <p>
                      {invite.state === 'accepted'
                        ? '관리자 등록이 완료된 초대예요.'
                        : invite.state === 'revoked'
                          ? '취소된 초대예요.'
                          : '초대가 만료됐어요. 대표에게 새 초대를 요청해 주세요.'}
                    </p>
                    <Button asChild>
                      <Link href="/login">로그인</Link>
                    </Button>
                  </CompanyEmpty>
                ) : !session.account ? (
                  <SkeletonState compact />
                ) : user && !matching ? (
                  <CompanyEmpty>
                    <p>현재 다른 계정으로 로그인되어 있어요.</p>
                    <Button
                      disabled={busy}
                      onClick={() => {
                        if (busy) return;
                        resetClaim();
                        logout.mutate();
                      }}
                    >
                      {busy ? '계정 변경 중…' : '로그아웃하고 계정 변경'}
                    </Button>
                  </CompanyEmpty>
                ) : matching ? (
                  <CompanyEmpty>
                    <p role="status">홈에서 초대를 확인할 수 있게 준비해요.</p>
                    {error && (
                      <Button
                        onClick={() => {
                          logout.reset();
                          claimInvite();
                        }}
                      >
                        다시 시도
                      </Button>
                    )}
                  </CompanyEmpty>
                ) : invite.existingAccount ? (
                  <CompanyEmpty>
                    <h2>이미 계정이 있어요</h2>
                    <p>로그인하면 홈에서 초대를 수락할 수 있어요.</p>
                    <Button asChild>
                      <Link href={'/login?adminInvite=' + param}>
                        로그인하기
                      </Link>
                    </Button>
                  </CompanyEmpty>
                ) : (
                  <CompanyEmpty>
                    <h2>먼저 계정을 만들어 주세요</h2>
                    <p>가입을 마치면 홈에서 초대를 수락할 수 있어요.</p>
                    <Button asChild>
                      <Link href={'/signup?adminInvite=' + param}>
                        회원가입하기
                      </Link>
                    </Button>
                  </CompanyEmpty>
                )}
              </>
            )
          )}
          {error && <CompanyError>{error}</CompanyError>}
        </section>
      </Right>
    </Layout>
  );
}
