'use client';
import { useProduct } from '@/providers/ProductProvider';

import { useState } from 'react';

import { useStored } from '@/features/workspace/hooks/useStored';

import { useHomeSpaces } from '@/features/home/hooks/useHomeSpaces';

export type HomeState = 'default' | 'empty' | 'no-report';
export function useDashboard({
  sample = false,
  state = 'default',
}: {
  sample?: boolean;
  state?: HomeState;
}) {
  const product = useProduct();
  const spaces = useHomeSpaces(sample, sample && state === 'empty');
  const [profile] = useStored('profile', {
    name: '이승열',
    email: 'seungyeol@raongames.io',
  });
  const [picker, setPicker] = useState(false);
  const allDocuments = spaces.flatMap((space) =>
    space.docs.map((doc) => ({ ...doc, space })),
  );
  const previewOrder = [
    '11월 4주차 주간 보고',
    '블록 이벤트 밸런스 개선안',
    '겨울 업데이트 성과 보고',
    '서버 점검 공지 개선 보고',
    '몬스터 디펜스 주간 회의록',
  ];
  const recent = (
    sample
      ? [...allDocuments].sort((a, b) => {
          const ai = previewOrder.indexOf(a.id),
            bi = previewOrder.indexOf(b.id);
          return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
        })
      : allDocuments
  ).slice(0, 5);
  const companies = product?.account.companies ?? [];
  const noCompany = !!product && companies.length === 0;
  const managementOnly =
    companies.length > 0 && companies.every((c) => c.role === 'admin');
  const awaitingSpace = !!product && !managementOnly && spaces.length === 0;
  const base = '/spaces/' + (spaces[0]?.id || 'local');
  return {
    sample,
    state,
    product,
    spaces,
    profile,
    picker,
    setPicker,
    recent,
    noCompany,
    managementOnly,
    awaitingSpace,
    base,
  };
}
export type DashboardState = ReturnType<typeof useDashboard>;
