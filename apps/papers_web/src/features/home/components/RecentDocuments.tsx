'use client';
import { assistantClassNames } from "@/features/assistant/components/assistantStyles";

import { homeClassNames } from "@/features/home/components/homeStyles";

import Link from 'next/link';

import { SpaceAvatar as Initial } from '@/components/common/SpaceAvatar';
import { Button } from '@/components/ui';

import { documents } from '@/features/home/__fixtures__/sample';
import { boardReference } from '@/features/board/__fixtures__/boardReference';

import type { DashboardState } from '../hooks/useDashboard';
export function RecentDocuments(model: DashboardState) {
  const { product, setPicker, recent, noCompany, managementOnly, awaitingSpace } = model;
  return (
          <section className={assistantClassNames(homeClassNames("homeV3Recent"))}>
            <h2>최근 문서</h2>
            {recent.length ? (
              <div>
                {recent.map((doc) => {
                  const meta = documents.find((d) => d[0] === doc.id);
                  const reference = boardReference[doc.id];
                  return (
                    <Link
                      key={doc.space.id + '/' + doc.id}
                      href={
                        '/spaces/' +
                        doc.space.id +
                        '/docs/' +
                        encodeURIComponent(doc.id) +
                        (doc.status === '작성한 문서' ? '/edit' : '')
                      }
                    >
                      <b>{doc.title || '제목 없음'}</b>
                      <span
                        className={assistantClassNames(homeClassNames('homeV3Label ' +
                          (meta?.[4] || reference?.tone || 'daily')))}
                      >
                        {meta?.[3] || reference?.label || '문서'}
                      </span>
                      <span className={assistantClassNames(homeClassNames('homeV3Status status-' + doc.status))}>
                        {doc.status === '작성한 문서' ? '작성 중' : doc.status}
                      </span>
                      <Initial
                        name={doc.space.name}
                        color={doc.space.color}
                        avatar={doc.space.avatar}
                        small
                      />
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className={assistantClassNames(homeClassNames("homeV3Empty"))}>
                <span className={assistantClassNames(homeClassNames("omokAvatar"))} />
                <h3>
                  {managementOnly
                    ? '회사의 작업 공간을 관리해요'
                    : noCompany
                      ? '회사에 참여하면 시작할 수 있어요'
                      : awaitingSpace
                        ? '참여할 부서를 기다리고 있어요'
                        : '문서를 작성해 보러 가요!'}
                </h3>
                <p>
                  {managementOnly ? (
                    '관리자 계정에서는 일반 문서 본문이 표시되지 않아요. 구성원과 부서를 관리할 수 있어요.'
                  ) : noCompany ? (
                    '회사를 만들거나 초대를 수락하면 이곳에서 문서를 작성하고 확인할 수 있어요.'
                  ) : awaitingSpace ? (
                    '관리자에게 부서 참여를 요청해 주세요. 참여하면 이곳에서 문서를 작성하고 확인할 수 있어요.'
                  ) : product ? (
                    '템플릿과 블록을 활용해 첫 문서를 작성해 보세요. AI 초안 작성은 준비 중이에요.'
                  ) : (
                    <>
                      템플릿을 고르거나 오목이에게 말만 해도
                      <br />첫 보고서가 금방 만들어져요.
                    </>
                  )}
                </p>
                {!awaitingSpace && (
                  <div>
                    <Button onClick={() => setPicker(true)}>
                      오목이에게 요청하기
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
  );
}
