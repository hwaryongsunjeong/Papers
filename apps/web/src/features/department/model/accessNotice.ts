import { save } from '@/features/workspace/model/fixtures';

export const accessDeniedText = '접근 권한이 없어요.';
export const accessNoticeKey = 'access-notice';

/** 렌더 밖(이펙트·타이머)에서 셸 토스트 문구를 쓴다. */
export function setAccessNotice(message: string) {
  if (save(accessNoticeKey, message))
    window.dispatchEvent(new Event('pb-storage'));
}
