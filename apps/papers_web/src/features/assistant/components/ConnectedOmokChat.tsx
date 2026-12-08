'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import Link from 'next/link';

import { useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui';
import { OmokProfileSheet } from '@/features/assistant/components/OmokProfileSheet';

export function ConnectedOmokChat({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [profile, setProfile] = useState(false);
  return (
    <Dialog
      modal={false}
      open={open}
      onOpenChange={(value) => !value && onClose()}
    >
      <DialogContent
        className={assistantClassNames('floatingOmokChat')}
        showOverlay={false}
        showCloseButton={false}
        aria-describedby={undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (profile) {
            e.preventDefault();
            setProfile(false);
          }
        }}
      >
        <div
          className={assistantClassNames('floatingOmokConversation')}
          inert={profile}
        >
          <header>
            <button
              className={assistantClassNames('floatingOmokChatIdentity')}
              onClick={() => setProfile(true)}
              aria-label="오목이 프로필 보기"
            >
              <span
                className={assistantClassNames(homeClassNames('omokAvatar'))}
              />
              <span>
                <DialogTitle>오목이</DialogTitle>
                <small>문서와 동료를 연결하는 작은 도우미</small>
              </span>
            </button>
            <button
              className={assistantClassNames('omokClose')}
              onClick={onClose}
              aria-label="오목이 대화 닫기"
            >
              <X size={18} />
            </button>
          </header>
          <div
            className={assistantClassNames(
              'floatingOmokMessages omokConnectedBody',
            )}
          >
            <div className={assistantClassNames('omokConnectedWelcome')}>
              <span
                className={assistantClassNames(homeClassNames('omokAvatar'))}
              />
              <span className={assistantClassNames('omokServiceBadge')}>
                AI 답변 준비 중
              </span>
              <h2>
                필요한 문서부터
                <br />
                함께 찾아볼까요?
              </h2>
              <p>
                오목이의 AI 답변은 아직 연결되지 않았어요.
                <br />
                지금은 통합 검색으로 문서를 찾을 수 있어요.
              </p>
            </div>
            <Link
              className={assistantClassNames('omokSearchAction')}
              href="/search"
              onClick={onClose}
            >
              <span className={assistantClassNames('omokSearchIcon')}>
                <Search size={20} />
              </span>
              <span>
                <strong>문서 검색하기</strong>
                <small>제목이나 기억나는 내용으로 찾아보세요</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
            <div className={assistantClassNames('omokSearchTips')}>
              <strong>이렇게 검색해 보세요</strong>
              <p>
                문서 제목의 일부나 업무 키워드를 입력하고, 부서와 문서 상태로
                범위를 좁혀보세요.
              </p>
              <p>내 계정에 허용된 문서와 정보만 표시돼요.</p>
            </div>
          </div>
          <footer className={assistantClassNames('omokConnectedFooter')}>
            <span className={assistantClassNames('omokServiceDot')} />
            AI 답변 연결 전에는 질문을 전송하지 않아요.
          </footer>
        </div>
        {profile && <OmokProfileSheet onClose={() => setProfile(false)} />}
      </DialogContent>
    </Dialog>
  );
}
