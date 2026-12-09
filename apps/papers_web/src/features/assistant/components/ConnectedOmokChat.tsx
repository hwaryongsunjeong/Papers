'use client';
import { assistantClassNames } from '@/features/assistant/components/assistantStyles';

import { homeClassNames } from '@/features/home/components/homeStyles';

import Link from 'next/link';

import { useState } from 'react';
import { ArrowUpRight, House, X } from 'lucide-react';

import { DialogClose, DialogTitle } from '@/components/ui';
import { OmokChatFrame } from './OmokChatFrame';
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
    <OmokChatFrame
      open={open}
      onClose={onClose}
      profile={profile}
      closeProfile={() => setProfile(false)}
    >
      <>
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
            <DialogClose asChild>
              <button
                className={assistantClassNames('omokClose')}
                aria-label="오목이 대화 닫기"
              >
                <X size={18} />
              </button>
            </DialogClose>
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
                업무 홈에서 팀의 문서를 확인해 주세요.
              </p>
            </div>
            <Link
              className={assistantClassNames('omokSearchAction')}
              href="/"
              onClick={onClose}
            >
              <span className={assistantClassNames('omokSearchIcon')}>
                <House size={20} />
              </span>
              <span>
                <strong>업무 홈으로</strong>
                <small>진행 중인 문서와 팀의 확정 문서 확인</small>
              </span>
              <ArrowUpRight size={18} />
            </Link>
            <div className={assistantClassNames('omokSearchTips')}>
              <strong>문서를 확인하는 방법</strong>
              <p>칸반 보드에서 제목으로 문서를 찾거나 상태별로 확인하세요.</p>
              <p>내 계정에 허용된 문서와 정보만 표시돼요.</p>
            </div>
          </div>
          <footer className={assistantClassNames('omokConnectedFooter')}>
            <span className={assistantClassNames('omokServiceDot')} />
            AI 답변 연결 전에는 질문을 전송하지 않아요.
          </footer>
        </div>
        {profile && <OmokProfileSheet onClose={() => setProfile(false)} />}
      </>
    </OmokChatFrame>
  );
}
