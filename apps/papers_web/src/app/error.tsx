'use client';
import { Missing } from '@/features/marketing/components/Missing';

// 화면을 그리다 서버·렌더 오류가 나면 500 화면을 보여 준다.
export default function Error() {
  return <Missing status={500} />;
}
