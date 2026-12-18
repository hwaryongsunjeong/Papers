'use client';
import { useRef, useState } from 'react';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import type { CreateParentMail, DocumentDetail } from '@papers/schemas';
import { Button, Checkbox, FormSelect, Input } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { V2ApiError } from '@/lib/api/v2-client';
import {
  createParentMail,
  listParentMails,
  parentMailSchedule,
  readParentMailPreview,
} from '../api/parent-mails-v2';
import {
  ParentMailHistory,
  deliveryLabel,
  waitingForDelivery,
  mailStatusLabel,
  mailTime,
} from './ParentMailHistory';

export function ParentMailActions({
  document: doc,
}: {
  document: DocumentDetail;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('now');
  const [scheduled, setScheduled] = useState('');
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<CreateParentMail | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const lock = useRef(false);
  const allowed =
    doc.kind === 'lms_parent' &&
    doc.status === 'confirmed' &&
    session.user.department_key === 'service' &&
    doc.department_key === 'service';
  const key = ['private', session.user.id, 'document-parent-mails', doc.id];
  const previewKey = [...key, 'preview'];
  const preview = useQuery({
    queryKey: previewKey,
    queryFn: ({ signal }) => readParentMailPreview(doc.id, signal),
    enabled: open && allowed,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const list = useInfiniteQuery({
    queryKey: [...key, 'list'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      listParentMails(doc.id, pageParam, signal),
    getNextPageParam: (p) => p.next_cursor ?? undefined,
    refetchInterval: (q) =>
      !q.state.error &&
      q.state.data?.pages.some((page) =>
        page.items.some((mail) => waitingForDelivery(mail)),
      )
        ? 30000
        : false,
    enabled: open && allowed,
    retry: false,
  });
  const create = useApiMutation<
    CreateParentMail,
    Awaited<ReturnType<typeof createParentMail>>
  >({
    csrfToken: session.csrf_token,
    errorToast: false,
    mutationFn: (input) => createParentMail(doc.id, input, session),
    invalidate: () => [[...key, 'list']],
    onSuccess: (mail) => {
      setSelected(mail.id);
      setSubmitted(true);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: [...key, 'list'] });
    },
  });
  const details = preview.data;
  const revision = details
    ? `${details.source_version}:${details.reference_revision}`
    : null;
  const confirmed = !!revision && confirmedFor === revision;
  const needsReview =
    create.error instanceof V2ApiError &&
    ['RECIPIENT_CHANGED', 'VERSION_CONFLICT', 'CONSENT_DENIED'].includes(
      create.error.code,
    );
  const error =
    formError ||
    create.error?.message ||
    preview.error?.message ||
    list.error?.message;
  const ready =
    details?.requests_enabled &&
    details.consent.granted &&
    confirmed &&
    !preview.isError &&
    !preview.isFetching &&
    !submitted &&
    !needsReview;
  const reset = () => {
    setAttempt(null);
    setSubmitted(false);
    setConfirmedFor(null);
    setFormError('');
    create.reset();
    void preview.refetch();
  };
  const request = async () => {
    if (lock.current || !details || !ready) return;
    lock.current = true;
    setFormError('');
    try {
      const input = attempt ?? {
        request_id: crypto.randomUUID(),
        expected_version: details.source_version,
        expected_recipient_revision: details.reference_revision,
        ...(mode === 'scheduled'
          ? { scheduled_at: parentMailSchedule(scheduled) }
          : {}),
      };
      setAttempt(input);
      await create.mutateAsync(input);
    } catch (e) {
      if (!(e instanceof V2ApiError))
        setFormError(e instanceof Error ? e.message : '요청하지 못했어요.');
    } finally {
      lock.current = false;
    }
  };
  if (!allowed) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Mail size={15} aria-hidden />
        학부모 전송
      </Button>
      <WorkspaceDialog
        open={open}
        onOpenChange={setOpen}
        title="학부모 전송"
        className="sm:max-w-[640px]"
      >
        <div className="mt-4 grid gap-4">
          <p className="m-0 break-words text-sm text-muted-foreground">
            {doc.title}
          </p>
          {details ? (
            <>
              <div className="grid gap-2 rounded-xl bg-muted/50 p-4 text-sm">
                <p className="m-0">학습자: {details.learner.name}</p>
                <p className="m-0 break-all">
                  받는 사람: {details.guardian_email}
                </p>
                <p className="m-0">
                  보호자 동의:{' '}
                  {details.consent.granted ? '동의함' : '동의하지 않음'}
                </p>
              </div>
              {!details.requests_enabled && (
                <p role="status" className="m-0 text-sm text-muted-foreground">
                  현재 학부모 메일 발송 준비 중이에요. 새 요청은 할 수 없지만
                  기존 요청의 상태와 이력을 확인할 수 있어요.
                </p>
              )}
              {!details.consent.granted && (
                <p role="status" className="m-0 text-sm text-destructive">
                  보호자 동의가 없어 발송할 수 없어요.
                </p>
              )}
              <fieldset
                disabled={
                  !details.requests_enabled ||
                  !details.consent.granted ||
                  create.isPending ||
                  !!attempt ||
                  submitted
                }
                className="m-0 grid min-w-0 gap-3 border-0 p-0"
              >
                <label className="grid gap-2 text-sm">
                  발송 시점
                  <FormSelect
                    value={mode}
                    onValueChange={setMode}
                    aria-label="발송 시점"
                  >
                    <option value="now">지금 요청</option>
                    <option value="scheduled">예약 요청</option>
                  </FormSelect>
                </label>
                {mode === 'scheduled' && (
                  <label className="grid gap-2 text-sm">
                    예약 날짜와 시간
                    <Input
                      type="datetime-local"
                      aria-label="예약 날짜와 시간"
                      value={scheduled}
                      onChange={(e) => setScheduled(e.target.value)}
                    />
                    <span className="text-xs text-muted-foreground">
                      기기 시간대 기준 · 현재 시각 이후 30일 이내
                    </span>
                  </label>
                )}
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={confirmed}
                    onCheckedChange={(value) =>
                      setConfirmedFor(value === true ? revision : null)
                    }
                    aria-label="수신자와 발송 내용을 확인했어요"
                  />
                  수신자와 보고서 내용을 확인했어요.
                </label>
              </fieldset>
              <p className="m-0 text-xs text-muted-foreground">
                발송 직전에 보호자 동의와 수신자를 다시 확인해요. 발송 접수
                완료는 수신함 도착을 뜻하지 않아요.
              </p>
            </>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              {preview.isError
                ? '수신 정보를 확인하지 못했어요.'
                : '수신 정보를 확인하고 있어요…'}
            </p>
          )}
          {error && (
            <p role="alert" className="m-0 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              닫기
            </Button>
            {(preview.isError || needsReview) && (
              <Button
                variant="outline"
                disabled={create.isPending || preview.isFetching}
                onClick={reset}
              >
                정보 다시 확인
              </Button>
            )}
            <Button
              disabled={!ready || create.isPending}
              onClick={() => void request()}
            >
              {submitted
                ? '요청 접수 완료'
                : create.isPending
                  ? '요청 중…'
                  : attempt
                    ? '같은 요청 다시 시도'
                    : mode === 'scheduled'
                      ? '예약 요청'
                      : '발송 요청'}
            </Button>
          </div>
          <section
            aria-label="발송 요청 목록"
            className="border-t border-border pt-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">발송 요청·이력</h3>
              <Button
                variant="ghost"
                size="sm"
                disabled={list.isFetching}
                onClick={() => void list.refetch()}
              >
                목록 새로고침
              </Button>
            </div>
            {list.isPending ? (
              <p className="text-sm text-muted-foreground">
                요청 목록을 불러오고 있어요…
              </p>
            ) : !list.data?.pages[0].items.length && !list.isError ? (
              <p className="text-sm text-muted-foreground">
                아직 발송 요청이 없어요.
              </p>
            ) : null}
            <ul className="m-0 grid list-none gap-2 p-0">
              {list.data?.pages
                .flatMap((p) => p.items)
                .map((mail) => (
                  <li key={mail.id}>
                    <Button
                      variant="ghost"
                      className="h-auto w-full justify-between gap-2 whitespace-normal py-3 text-left"
                      aria-pressed={selected === mail.id}
                      onClick={() => setSelected(mail.id)}
                    >
                      <span>
                        {mailStatusLabel[mail.status]}
                        {mail.status === 'sent' && mail.delivery
                          ? ' · ' + deliveryLabel[mail.delivery.status]
                          : ''}{' '}
                        · {mail.recipient_email_masked}
                      </span>
                      <time className="text-xs" dateTime={mail.created_at}>
                        {mailTime(mail.created_at)}
                      </time>
                    </Button>
                  </li>
                ))}
            </ul>
            {list.hasNextPage && (
              <Button
                variant="outline"
                size="sm"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                요청 더 보기
              </Button>
            )}
            {open && selected && (
              <ParentMailHistory
                key={selected}
                id={selected}
                onChanged={() => {
                  void client.invalidateQueries({ queryKey: [...key, 'list'] });
                  reset();
                }}
              />
            )}
          </section>
        </div>
      </WorkspaceDialog>
    </>
  );
}
