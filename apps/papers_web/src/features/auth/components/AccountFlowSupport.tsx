'use client';
import { authClassNames } from '@/features/auth/components/authStyles';

import { readRaw } from '@/store/preview-store';

export const subscribe = () => () => {};
export const previewSession = () => {
  return readRaw('pb-auth-preview-signed-in') === 'true';
};
export type Field = 'email' | 'name' | 'password' | 'confirm';
export function InvitationCard() {
  return (
    <div className={authClassNames('notice authInvitationCard')}>
      <span aria-hidden>테트</span>
      <div>
        <b>라온게임즈 · 테트리스RPG</b>
        <p>이승열님이 직원으로 초대했어요</p>
      </div>
    </div>
  );
}
