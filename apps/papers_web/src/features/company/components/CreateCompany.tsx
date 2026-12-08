'use client';
import { SkeletonState } from '@/components/common/LoadingState';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from '@/features/auth/api/session';
import { createCompany } from '@/features/company/api/companies';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import {
  CompanyEmpty,
  CompanyError,
} from '@/features/company/components/CompanyUi';
import { Onboarding } from '@/components/common/Onboarding';
import { Input, Button } from '@/components/ui';
import { FormField } from '@/components/common/FormField';
export function CreateCompany() {
  const session = useSession(),
    router = useRouter();
  const [name, setName] = useState(''),
    [size, setSize] = useState('');
  const request = useRef<{ body: string; id: string } | null>(null);
  const create = useApiMutation({
    mutationFn: (body: string, csrf) => {
      // 같은 입력으로 다시 보내면 같은 requestId를 써서 회사가 두 번 생기지 않게 한다.
      if (request.current?.body !== body)
        request.current = { body, id: crypto.randomUUID() };
      return createCompany(
        { ...JSON.parse(body), requestId: request.current.id },
        csrf,
      );
    },
    errorToast: false,
    onSuccess: async (result) => {
      await session.refresh().catch(() => undefined);
      router.push(`/companies/${result.companyId}/administrators`);
    },
  });
  const busy = create.isPending;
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
        <div>
          {session.isError ? (
            <p role="alert">계정을 확인하지 못했어요.</p>
          ) : session.isPending ? (
            <SkeletonState compact />
          ) : (
            <p>로그인이 필요해요.</p>
          )}{' '}
          <Link href="/login">로그인</Link>
          <Button variant="ghost" onClick={() => void session.refetch()}>
            다시 확인
          </Button>
        </div>
      ) : owned || session.account.canCreateCompany === false ? (
        <CompanyEmpty>
          <h2>이미 만든 회사가 있어요</h2>
          <p>{owned?.name ?? '이 계정의 회사 등록이 완료되어 있어요.'}</p>
          <Button asChild>
            <Link href={owned ? `/companies/${owned.id}/administrators` : '/'}>
              {owned ? '회사 관리하기' : '홈으로'}
            </Link>
          </Button>
        </CompanyEmpty>
      ) : (
        <form
          className="grid gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (busy || !name.trim() || !size) return;
            create.mutate(
              JSON.stringify({ name: name.trim(), employeeRange: size }),
            );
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
          <fieldset className="m-0 min-w-0 border-0 p-0" disabled={busy}>
            <legend className="mb-3 text-[14px] font-semibold">
              회사 규모
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                ['1-5', '1~5명'],
                ['6-10', '6~10명'],
                ['11-15', '11~15명'],
                ['16+', '16명 이상'],
              ].map(([value, label]) => (
                <label
                  key={value}
                  data-selected={size === value}
                  className="flex cursor-pointer items-center gap-[9px] rounded-xl border border-[#e4e1e7] p-[15px] text-[14px] data-[selected=true]:border-primary data-[selected=true]:bg-[#fbf3f6] data-[selected=true]:text-primary"
                >
                  <input
                    className="accent-primary"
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
          {create.error && (
            <CompanyError>
              {create.error.message || '회사를 만들지 못했어요.'}
            </CompanyError>
          )}
          <div className="flex justify-end gap-2.5 pt-3 max-narrow:flex-wrap">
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
