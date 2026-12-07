'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/api/session';
import { api } from '@/lib/api/client';
import { Onboarding } from '../Onboarding';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/FormField';
import '@/styles/company-management.css';
export default function Page() {
  const session = useSession(),
    router = useRouter();
  const [name, setName] = useState(''),
    [size, setSize] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const request = useRef<{ body: string; id: string } | null>(null);
  const owned = session.account?.companies?.find((c) => c.isOwner);
  return (
    <Onboarding
      company
      caption={
        <>
          함께 일할 공간을
          <br />
          준비해 볼까요?
        </>
      }
      detail="회사 등록은 나중에 해도 괜찮아요."
      title="우리 회사 만들기"
      description="회사 이름과 팀 규모를 알려주세요."
    >
      {!session.account?.user ? (
        <p role="status">
          {session.isError
            ? '계정을 확인하지 못했어요.'
            : '로그인 정보를 확인하고 있어요.'}{' '}
          <Link href="/login">로그인</Link>
          <Button variant="ghost" onClick={() => void session.refetch()}>
            다시 확인
          </Button>
        </p>
      ) : owned || session.account.canCreateCompany === false ? (
        <div className="companyEmpty">
          <h2>이미 만든 회사가 있어요</h2>
          <p>{owned?.name ?? '이 계정의 회사 등록이 완료되어 있어요.'}</p>
          <Button asChild>
            <Link href={owned ? `/companies/${owned.id}/administrators` : '/'}>
              {owned ? '회사 관리하기' : '홈으로'}
            </Link>
          </Button>
        </div>
      ) : (
        <form
          className="companyCreateForm"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy || !name.trim() || !size) return;
            const body = JSON.stringify({
              name: name.trim(),
              employeeRange: size,
            });
            if (request.current?.body !== body)
              request.current = { body, id: crypto.randomUUID() };
            setBusy(true);
            setError('');
            try {
              const result = await api<{ companyId: string }>(
                'identity',
                '/companies',
                {
                  method: 'POST',
                  csrf: session.account!.csrfToken,
                  body: { ...JSON.parse(body), requestId: request.current.id },
                },
              );
              await session.refresh().catch(() => undefined);
              router.push(`/companies/${result.companyId}/administrators`);
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : '회사를 만들지 못했어요.',
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <FormField id="company" label="회사 이름" required>
            <Input
              id="company"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="회사 이름을 입력해 주세요"
              autoComplete="organization"
              required
              disabled={busy}
            />
          </FormField>
          <fieldset disabled={busy}>
            <legend>회사 규모</legend>
            <div className="companySizeOptions">
              {[
                ['1-5', '1~5명'],
                ['6-10', '6~10명'],
                ['11-15', '11~15명'],
                ['16+', '16명 이상'],
              ].map(([value, label]) => (
                <label key={value} data-selected={size === value}>
                  <input
                    type="radio"
                    name="employeeRange"
                    value={value}
                    checked={size === value}
                    onChange={() => setSize(value)}
                    required
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="companyError">
              {error}
            </p>
          )}
          <div className="companyFormActions">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => router.push('/')}
            >
              건너뛰기
            </Button>
            <Button disabled={busy || !name.trim() || !size}>
              {busy ? '만드는 중…' : '회사 만들기'}
            </Button>
          </div>
        </form>
      )}
    </Onboarding>
  );
}
