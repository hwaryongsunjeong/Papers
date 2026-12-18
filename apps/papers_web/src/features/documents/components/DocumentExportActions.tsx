'use client';
import { V2ApiError } from '@/lib/api/v2-client';
import { documentDetailKey } from '../api/documents-v2';
import { useApiMutation } from '@/lib/api/use-api-mutation';
import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, LoaderCircle } from 'lucide-react';
import {
  courseReportDataSchema,
  type DocumentDetail,
  type DocumentExportFormat,
} from '@papers/schemas';
import { Button, FormSelect } from '@/components/ui';
import { WorkspaceDialog } from '@/features/workspace/components/WorkspaceDialog';
import { useAuthenticatedIdentity } from '@/features/auth/components/WorkspaceAuth';
import {
  createDocumentExport,
  readDocumentExport,
  downloadDocumentExport,
} from '../api/exports-v2';

export function DocumentExportActions({
  document: doc,
}: {
  document: DocumentDetail;
}) {
  const session = useAuthenticatedIdentity()!;
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<DocumentExportFormat>('pdf');
  const [jobId, setJobId] = useState<string | null>(null);
  const requestId = useRef<string | null>(null);
  const lock = useRef(false);
  const csv =
    ['lms_summary', 'lms_parent'].includes(doc.kind) ||
    (doc.kind === 'lms_course' &&
      courseReportDataSchema.safeParse(doc.report_data).success);
  const create = useApiMutation<
    void,
    Awaited<ReturnType<typeof createDocumentExport>>
  >({
    csrfToken: session.csrf_token,
    errorToast: false,
    mutationFn: () =>
      createDocumentExport(
        doc.id,
        {
          request_id: (requestId.current ??= crypto.randomUUID()),
          format,
          expected_version: doc.version,
        },
        session,
      ),
    onSuccess: (job) => setJobId(job.id),
  });
  const status = useQuery({
    queryKey: ['private', session.user.id, 'document-export', jobId],
    queryFn: ({ signal }) => readDocumentExport(jobId!, signal),
    enabled: open && !!jobId,
    retry: false,
    refetchInterval: (query) =>
      !query.state.error &&
      ['queued', 'processing'].includes(query.state.data?.status ?? '')
        ? 2000
        : false,
  });
  const download = useMutation({
    mutationFn: () => downloadDocumentExport(jobId!),
  });
  const job = status.data;
  const error = create.error ?? status.error ?? download.error;
  const expired =
    job?.status === 'expired' ||
    (error instanceof V2ApiError && error.status === 410);
  const terminal = job?.status === 'failed' || expired;
  const changed =
    error instanceof V2ApiError &&
    ['VERSION_CONFLICT', 'EXPORT_SOURCE_CHANGED'].includes(error.code);
  const reset = () => {
    setJobId(null);
    requestId.current = null;
    create.reset();
    download.reset();
  };
  const busy = create.isPending || download.isPending;
  const start = async () => {
    if (lock.current) return;
    lock.current = true;
    try {
      await create.mutateAsync();
    } catch {
      /* Inline error preserves request ID. */
    } finally {
      lock.current = false;
    }
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Download size={15} aria-hidden />
        내보내기
      </Button>
      <WorkspaceDialog
        open={open}
        onOpenChange={setOpen}
        title="문서 내보내기"
        className="sm:max-w-[480px]"
      >
        <div className="mt-4 grid gap-4">
          <p className="m-0 break-words text-sm text-muted-foreground">
            {doc.title}
          </p>
          <label className="grid gap-2 text-sm">
            파일 형식
            <FormSelect
              value={format}
              disabled={busy || !!jobId || !create.isIdle}
              onValueChange={(value) =>
                setFormat(value as DocumentExportFormat)
              }
            >
              <option value="pdf">PDF</option>
              {csv && <option value="csv">CSV</option>}
            </FormSelect>
          </label>
          <p role="status" className="m-0 text-sm text-muted-foreground">
            {job?.status === 'ready' && !expired
              ? '파일이 준비됐어요. 다운로드해 주세요.'
              : terminal
                ? expired
                  ? '파일이 만료됐어요. 새로 만들어 주세요.'
                  : '파일을 만들지 못했어요. 다시 요청해 주세요.'
                : jobId
                  ? '파일을 만들고 있어요. 창을 닫아도 서버에서 계속 처리해요.'
                  : '현재 저장된 문서 내용으로 파일을 만들어요.'}
          </p>
          {error && (
            <p role="alert" className="m-0 text-sm text-destructive">
              {error.message}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setOpen(false)}>
              닫기
            </Button>
            {changed ? (
              <Button
                onClick={() =>
                  void client.invalidateQueries({
                    queryKey: documentDetailKey(doc.id),
                  })
                }
              >
                문서 새로고침
              </Button>
            ) : terminal ? (
              <Button onClick={reset}>새로 만들기</Button>
            ) : job?.status === 'ready' ? (
              <Button disabled={busy} onClick={() => download.mutate()}>
                {download.isPending
                  ? '연결 중…'
                  : `${format.toUpperCase()} 다운로드`}
              </Button>
            ) : jobId ? (
              <Button
                disabled={status.isFetching}
                onClick={() => void status.refetch()}
              >
                {status.isFetching && (
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                    aria-hidden
                  />
                )}
                상태 다시 확인
              </Button>
            ) : (
              <Button disabled={busy} onClick={() => void start()}>
                {busy
                  ? '요청 중…'
                  : create.isError
                    ? '다시 시도'
                    : `${format.toUpperCase()} 만들기`}
              </Button>
            )}
            {job?.status === 'ready' && !expired && !changed && (
              <Button variant="outline" disabled={busy} onClick={reset}>
                다른 형식으로 만들기
              </Button>
            )}
          </div>
        </div>
      </WorkspaceDialog>
    </>
  );
}
