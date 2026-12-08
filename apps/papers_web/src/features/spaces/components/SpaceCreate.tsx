'use client';

import Link from 'next/link';

import { Onboarding } from '@/app/(onboarding)/onboarding/Onboarding';

import { Button } from '@/components/ui';

import { useSpaceCreateState } from '../hooks/useSpaceCreateState';
import { SpaceCreateForm } from './SpaceCreateForm';
export function SpaceCreate(props: Parameters<typeof useSpaceCreateState>[0]) {
 const model = useSpaceCreateState(props);
 const { first, preview, account } = model;
  if (
    !preview &&
    account?.user &&
    !account.companies?.some(
      (company) => company.isAdministrator || company.role === 'admin',
    )
  ) {
    return (
      <Onboarding
        caption={
          <>
            팀이 함께할
            <br />
            공간을 준비해요
          </>
        }
        detail="관리자가 스페이스를 만들고 구성원을 초대해요."
        title="스페이스 추가하기"
        description="스페이스는 회사 관리자가 만들 수 있어요."
      >
        <div className="rounded-xl border bg-muted p-5 text-sm leading-7">
          <p>
            회사 관리자에게 새 스페이스를 요청해 주세요. 초대를 받으면 스페이스
            선택 메뉴에서 바로 참여할 수 있어요.
          </p>
          <p className="mt-3 text-muted-foreground">
            아직 최초 관리자를 등록하지 않았다면 홈의 관리자 등록 안내에서 먼저
            진행해 주세요.
          </p>
        </div>
        <Button asChild variant="outline" className="mt-5">
          <Link href="/">홈으로 돌아가기</Link>
        </Button>
      </Onboarding>
    );
  }
  
 return (
    <Onboarding
      caption={
        <>
          게임 하나에
          <br />
          스페이스 하나예요
        </>
      }
      detail="스페이스에서 보고서를 쓰고, 유저 반응 보고서를 받아요."
      title={first ? '첫 스페이스 만들기' : '스페이스 추가하기'}
      description="운영 중인 게임 하나를 정해 스페이스로 만들어요."
    >
      <SpaceCreateForm {...model} />
    </Onboarding>
  );
}
