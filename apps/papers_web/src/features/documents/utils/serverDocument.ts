import type { ServerDocument } from '@/lib/api/client';
export const statusLabel: Record<ServerDocument['status'], string> = {
  draft: '작성 중',
  review: '검토대기',
  approved: '확정',
  rejected: '반려',
};
export const viewStatus = { ...statusLabel, draft: '작성한 문서' };

export function startedAt(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return (
    new Intl.DateTimeFormat('ko-KR', {
      month: 'long',
      day: 'numeric',
      weekday: 'long',
      timeZone: 'Asia/Seoul',
    }).format(date) + ' 작성 시작'
  );
}

