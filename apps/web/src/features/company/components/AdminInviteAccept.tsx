'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Mail } from 'lucide-react';
import { useSession } from '@/features/auth/api/session';
import { api } from '@/lib/api/client';
import { Layout, Panel, Right } from '@/components/common/AuthLayout';
import { AuthBrand } from '@/features/auth/components/AuthControls';
import { Button } from '@/components/ui/button';
import { inviteOptions } from '../api/invitations';
import '@/styles/company-management.css';

export function AdminInviteAccept() {
  const { token } = useParams<{ token: string }>(),
    session = useSession(),
    router = useRouter();
  const query = useQuery(inviteOptions(token));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const invite = query.data,
    user = session.account?.user,
    matching = !!user && user.email === invite?.email,
    param = encodeURIComponent(token);
  const csrf = session.account?.csrfToken;
  const claimed = useRef(false);
  // A matching signed-in account moves on to the invitation on its home.
  const claim = useCallback(async () => {
    setError('');
    try {
      await api('identity', `/admin-invitations/${token}/claim`, {
        method: 'POST',
        csrf,
        body: {},
      });
      router.replace('/');
    } catch (error) {
      setError(
        error instanceof Error ? error.message : '초대를 확인하지 못했어요.',
      );
    }
  }, [token, csrf, router]);
  const ready = matching && invite?.state === 'pending';
  useEffect(() => {
    if (!ready || claimed.current) return;
    claimed.current = true;
    void Promise.resolve().then(claim);
  }, [ready, claim]);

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
        <section className="companyAccept">
          <AuthBrand />
          <span className="companyRoundIcon">
            <ShieldCheck size={25} />
          </span>
          <h1>
            {invite?.company ?? '회사'}
            <br />
            관리자 초대
          </h1>
          {query.isPending ? (
            <p role="status">초대를 확인하고 있어요.</p>
          ) : query.error ? (
            <p role="alert">{query.error.message}</p>
          ) : (
            invite && (
              <>
                <p className="companyInviteEmail">
                  <Mail size={16} />
                  {invite.email}
                </p>
                {invite.state !== 'pending' ? (
                  <div className="companyEmpty">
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
                  </div>
                ) : !session.account ? (
                  <p role="status">계정 확인 중…</p>
                ) : user && !matching ? (
                  <div className="companyEmpty">
                    <p>현재 다른 계정으로 로그인되어 있어요.</p>
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        if (busy) return;
                        setBusy(true);
                        setError('');
                        try {
                          await api('identity', '/auth/logout', {
                            method: 'POST',
                            csrf,
                          });
                          await session.refresh();
                        } catch (error) {
                          setError(
                            error instanceof Error
                              ? error.message
                              : '로그아웃하지 못했어요. 다시 시도해 주세요.',
                          );
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {busy ? '계정 변경 중…' : '로그아웃하고 계정 변경'}
                    </Button>
                  </div>
                ) : matching ? (
                  <div className="companyEmpty">
                    <p role="status">홈에서 초대를 확인할 수 있게 준비해요.</p>
                    {error && (
                      <Button onClick={() => void claim()}>다시 시도</Button>
                    )}
                  </div>
                ) : invite.existingAccount ? (
                  <div className="companyEmpty">
                    <h2>이미 계정이 있어요</h2>
                    <p>로그인하면 홈에서 초대를 수락할 수 있어요.</p>
                    <Button asChild>
                      <Link href={'/login?adminInvite=' + param}>
                        로그인하기
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="companyEmpty">
                    <h2>먼저 계정을 만들어 주세요</h2>
                    <p>가입을 마치면 홈에서 초대를 수락할 수 있어요.</p>
                    <Button asChild>
                      <Link href={'/signup?adminInvite=' + param}>
                        회원가입하기
                      </Link>
                    </Button>
                  </div>
                )}
              </>
            )
          )}
          {error && (
            <p role="alert" className="companyError">
              {error}
            </p>
          )}
        </section>
      </Right>
    </Layout>
  );
}
