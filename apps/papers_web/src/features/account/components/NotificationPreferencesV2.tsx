'use client';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthSession, NotificationPreferences } from '@papers/schemas';
import { Button, Switch } from '@/components/ui';
import {
  notificationPreferencesKey,
  readNotificationPreferences,
  saveNotificationPreferences,
} from '../api/preferences-v2';
const options = [
  [
    'comments',
    '댓글 알림',
    '내 문서와 참여 중인 문서에 새 댓글이 달리면 알려드려요.',
  ],
  ['review', '검토·승인 알림', '문서 검토 요청과 승인·반려 결과를 알려드려요.'],
  ['summary', '보고서 알림', '보고서 도착 알림의 수신 여부를 저장해요.'],
] as const;
export function NotificationPreferencesV2({
  session,
}: {
  session: AuthSession;
}) {
  const cache = useQueryClient();
  const key = notificationPreferencesKey(session.user.id);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => readNotificationPreferences(signal),
    retry: false,
  });
  const [draft, setDraft] = useState<NotificationPreferences | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const value = draft ?? query.data;
  const dirty =
    value &&
    query.data &&
    options.some(([key]) => value[key] !== query.data[key]);
  return (
    <section
      className="space-y-4 rounded-xl bg-muted p-6 md:p-8"
      aria-labelledby="notification-preferences-title"
    >
      <h2
        id="notification-preferences-title"
        className="m-0 text-base font-semibold"
      >
        알림 설정
      </h2>
      <p className="text-sm text-muted-foreground">
        변경한 설정은 저장 후 새로 생성되는 알림에 적용됩니다.
      </p>
      {query.isPending ? (
        <p role="status">알림 설정을 불러오는 중…</p>
      ) : query.isError ? (
        <div role="alert">
          <p>{query.error.message}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>
            설정 다시 불러오기
          </Button>
        </div>
      ) : null}
      {value && (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pending.current || !dirty) return;
            pending.current = true;
            setBusy(true);
            setError('');
            setSaved(false);
            try {
              const result = await saveNotificationPreferences(value, session);
              cache.setQueryData(key, result);
              setDraft(null);
              setSaved(true);
            } catch (error) {
              setError(
                error instanceof Error
                  ? error.message
                  : '알림 설정을 저장하지 못했어요.',
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          {options.map(([key, label, description]) => (
            <div
              key={key}
              className="flex items-center justify-between gap-5 border-b border-border py-3"
            >
              <div>
                <label
                  htmlFor={'notification-' + key}
                  className="text-sm font-semibold"
                >
                  {label}
                </label>
                <p
                  id={'notification-' + key + '-help'}
                  className="mt-1 text-sm text-muted-foreground"
                >
                  {description}
                </p>
              </div>
              <Switch
                id={'notification-' + key}
                aria-describedby={'notification-' + key + '-help'}
                checked={value[key]}
                disabled={busy}
                onCheckedChange={(checked) => {
                  setDraft({ ...value, [key]: checked });
                  setSaved(false);
                }}
              />
            </div>
          ))}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error} 선택한 설정은 유지되어 있어요.
            </p>
          )}
          {saved && (
            <p role="status" className="text-sm">
              알림 설정을 저장했어요.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || !draft}
              onClick={() => {
                setDraft(null);
                setError('');
                setSaved(false);
              }}
            >
              변경 취소
            </Button>
            <Button type="submit" disabled={busy || !dirty}>
              {busy ? '저장 중…' : '알림 설정 저장'}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
