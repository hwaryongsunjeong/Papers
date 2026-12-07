import { useRouter } from 'next/navigation';
import { type ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { InviteAccept } from '@/features/auth/components/InviteAccept';
import { inputClass } from '@/features/workspace/model/fields';
export function ConnectedAuth({
  signup,
  setSignup,
  setError,
  errorBox,
  csrf,
  busy,
  run,
  refreshAccount,
  inviteToken,
}: {
  signup: boolean;
  setSignup: (value: boolean) => void;
  setError: (value: string) => void;
  errorBox: ReactNode;
  csrf: string;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  refreshAccount: () => Promise<unknown>;
  inviteToken: string;
}) {
  const router = useRouter();

  if (signup)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
        <h1 className="text-2xl font-bold">이메일 인증 후 회사를 만들어요</h1>
        <p>가입 화면에서 이메일 인증을 먼저 완료해 주세요.</p>
        <Button asChild>
          <Link href="/signup">회원가입 계속하기</Link>
        </Button>
        <Button variant="ghost" onClick={() => setSignup(false)}>
          기존 계정으로 로그인
        </Button>
      </main>
    );
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
      <Link href="/login" className="text-sm text-muted-foreground">
        Papers
      </Link>
      <h1 className="text-2xl font-bold">
        {signup ? '회사 계정 만들기' : '로그인'}
      </h1>
      <p className="text-sm text-muted-foreground">
        {signup
          ? '회사를 만든 계정은 임원으로 등록됩니다. 이후 별도의 최초 관리자를 지정합니다.'
          : '계정에 저장된 회사와 문서를 불러옵니다.'}
      </p>
      {errorBox}
      <form
        method="post"
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          void run(async () => {
            if (signup) {
              router.push('/signup');
              return;
            }
            await api('identity', '/auth/login', {
              method: 'POST',
              csrf,
              body: {
                email: data.get('email'),
                password: data.get('password'),
              },
            });
            await refreshAccount();
          });
        }}
      >
        <label className="block text-sm">
          이메일
          <input
            required
            type="email"
            name="email"
            autoComplete="email"
            onChange={() => {
              setError('');
            }}
            className={inputClass}
          />
        </label>
        <label className="block text-sm">
          비밀번호
          <input
            required
            type="password"
            name="password"
            minLength={signup ? 12 : 1}
            maxLength={128}
            autoComplete={signup ? 'new-password' : 'current-password'}
            className={inputClass}
          />
        </label>
        <Button className="w-full" disabled={busy}>
          {signup ? '회사 만들기' : '로그인'}
        </Button>
      </form>
      <Button
        variant="ghost"
        disabled={busy}
        onClick={() => {
          if (!signup) {
            router.push('/signup');
            return;
          }
          setSignup(false);
          setError('');
        }}
      >
        {signup ? '기존 계정으로 로그인' : '새 회사 만들기'}
      </Button>
      {inviteToken && (
        <InviteAccept
          token={inviteToken}
          csrf={csrf!}
          busy={busy}
          run={run}
          done={refreshAccount}
        />
      )}
    </main>
  );
}
