'use client';
import type { ParentMailDelivery } from '@papers/schemas';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { Button } from '@/components/ui';
import {
  cancelParentMail,
  readParentMail,
  readParentMailHistory,
} from '../api/parent-mails-v2';

export const mailStatusLabel = {
  queued: '발송 대기',
  scheduled: '예약됨',
  processing: '발송 처리 중',
  sent: '발송 접수 완료',
  failed: '실패',
  blocked: '발송 차단',
  cancelled: '취소됨',
};
export const mailFailureLabel: Record<string, string> = {
  CONSENT_DENIED: '보호자 동의가 없어 발송을 차단했어요.',
  CONSENT_UNAVAILABLE: '보호자 동의를 확인하지 못했어요.',
  RECIPIENT_CHANGED: '수신자가 변경돼 발송을 차단했어요.',
  SOURCE_UNAVAILABLE: '문서를 확인하지 못했어요.',
  RENDER_FAILED: '첨부 파일을 만들지 못했어요.',
  SEND_FAILED: '발송 요청에 실패했어요.',
  DELIVERY_UNKNOWN:
    '발송 결과를 확인할 수 없어 자동 재발송을 막았어요. SES 결과 이벤트가 오면 자동으로 확인돼요.',
};
const actionLabel: Record<string, string> = {
  requested: '요청',
  scheduled: '예약',
  cancelled: '취소',
  processing: '처리 시작',
  retry_scheduled: '재시도 예약',
  sent: '발송 접수',
  failed: '실패',
  blocked: '차단',
};
export const mailTime = (value: string) =>
  new Date(value).toLocaleString('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export const deliveryLabel = {
  delayed: '지연',
  delivered: '전달됨',
  bounced: '반송',
  rejected: '거부',
  complained: '신고',
};
export function deliveryMessage(result?: ParentMailDelivery) {
  switch (result?.status) {
    case 'delayed':
      return '전달이 지연되고 있어요. SES가 재시도 중이에요.';
    case 'delivered':
      return '수신 서버에 전달됐어요. 열람 여부는 알 수 없어요.';
    case 'bounced':
      return result.detail?.startsWith('Transient')
        ? '일시적으로 반송됐어요.'
        : '반송됐어요. 보호자 주소를 확인해 주세요.';
    case 'rejected':
      return '메일 서비스가 발송을 거부했어요.';
    case 'complained':
      return '보호자가 스팸으로 신고했어요. 추가 발송은 피해 주세요.';
    default:
      return '전달 결과를 기다리는 중이에요.';
  }
}
export function waitingForDelivery(
  mail: Awaited<ReturnType<typeof readParentMail>>,
  now = Date.now(),
) {
  return (
    mail.status === 'sent' &&
    (!mail.delivery || mail.delivery.status === 'delayed') &&
    now - Date.parse(mail.sent_at) < 30 * 60 * 1000
  );
}

export function ParentMailHistory({
  id,
  onChanged,
}: {
  id: string;
  onChanged: () => void;
}) {
  const session = useAuthenticatedIdentity()!;
  const key = ['private', session.user.id, 'parent-mail', id];
  const status = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => readParentMail(id, signal),
    retry: false,
    refetchInterval: (q) => {
      const mail = q.state.data;
      if (q.state.error || !mail) return false;
      if (waitingForDelivery(mail)) return 30000;
      return ['queued', 'scheduled', 'processing'].includes(mail.status)
        ? 5000
        : false;
    },
  });
  const history = useInfiniteQuery({
    queryKey: [...key, 'history', status.data?.version],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      readParentMailHistory(id, pageParam, signal),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const cancel = useApiMutation<
    void,
    Awaited<ReturnType<typeof cancelParentMail>>
  >({
    csrfToken: session.csrf_token,
    errorToast: false,
    mutationFn: () => cancelParentMail(id, status.data!.version, session),
    invalidate: () => [key],
    onSuccess: onChanged,
    onError: () => {
      void status.refetch();
      onChanged();
    },
  });
  const current = status.data;
  const error = cancel.error ?? status.error ?? history.error;
  return (
    <section
      aria-label="선택한 발송 요청"
      className="mt-4 grid gap-3 rounded-xl bg-muted/50 p-4 text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {current ? mailStatusLabel[current.status] : '상태 확인 중…'}
        </strong>
        {current?.can_cancel && (
          <Button
            variant="outline"
            size="sm"
            disabled={cancel.isPending || status.isFetching || status.isError}
            onClick={() => {
              if (!cancel.isPending) cancel.mutate();
            }}
          >
            {cancel.isPending ? '취소 중…' : '발송 취소'}
          </Button>
        )}
      </div>
      {current && (
        <p className="m-0 break-words text-muted-foreground">
          {current.recipient_email_masked}
          {current.scheduled_at
            ? ` · 예약 ${mailTime(current.scheduled_at)}`
            : ''}
        </p>
      )}
      {current?.status === 'sent' && (
        <p
          className={
            current.delivery &&
            ['bounced', 'rejected', 'complained'].includes(
              current.delivery.status,
            )
              ? 'm-0 text-destructive'
              : 'm-0 text-muted-foreground'
          }
        >
          {deliveryMessage(current.delivery)}
          {current.delivery && (
            <time
              className="mt-1 block text-xs"
              dateTime={current.delivery.occurred_at}
            >
              {mailTime(current.delivery.occurred_at)}
            </time>
          )}
        </p>
      )}
      {current && 'error_code' in current && (
        <p role="status" className="m-0 text-destructive">
          {mailFailureLabel[current.error_code]}
        </p>
      )}
      {error && (
        <div role="alert">
          <p>{error.message}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void status.refetch();
              void history.refetch();
            }}
          >
            다시 확인
          </Button>
        </div>
      )}
      <ol className="m-0 grid list-none gap-2 p-0">
        {history.data?.pages
          .flatMap((p) => p.items)
          .map((item) => (
            <li key={item.id} className="flex flex-wrap justify-between gap-2">
              <span>
                {actionLabel[item.action] ?? item.action} ·{' '}
                {mailStatusLabel[item.status]}
              </span>
              <time
                dateTime={item.created_at}
                className="text-xs text-muted-foreground"
              >
                {mailTime(item.created_at)}
              </time>
            </li>
          ))}
      </ol>
      {history.hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          이력 더 보기
        </Button>
      )}
    </section>
  );
}
