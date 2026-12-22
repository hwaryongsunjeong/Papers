'use client';
import { useRef, useState } from 'react';
import { UploadReportEditor } from './UploadReportEditor';
import { FileText, CloudUpload, Sparkles, LoaderCircle } from 'lucide-react';
import {
  uploadReportLimit,
  uploadReportSchema,
  type UploadReport,
  documentFileLimit,
  extractDocumentFile,
  type ImportDocumentRequest,
} from '@papers/schemas';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Input,
} from '@/components/ui';

type Selection = { file: ImportDocumentRequest; text: string };
export function UploadDocumentDialog({
  onClose,
  onImport,
  onPreview,
  onSaveDraft,
}: {
  onPreview?: (
    file: ImportDocumentRequest,
    signal: AbortSignal,
  ) => Promise<UploadReport>;
  onSaveDraft: (
    file: ImportDocumentRequest,
    report: UploadReport,
  ) => Promise<void>;
  onClose: () => void;
  onImport: (file: ImportDocumentRequest, text: string) => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const pending = useRef(false);
  const [selection, setSelection] = useState<Selection>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<UploadReport>();
  const [generating, setGenerating] = useState(false);
  const active = useRef<AbortController | null>(null);
  const [dirty, setDirty] = useState(false);
  function discard() {
    if (dirty && !window.confirm('수정한 AI 초안을 버릴까요?')) return false;
    setDirty(false);
    setReport(undefined);
    setError('');
    return true;
  }
  function close() {
    if (busy || !discard()) return;
    active.current?.abort();
    active.current = null;
    onClose();
  }
  async function preview() {
    if (!onPreview || !selection || pending.current) return;
    const controller = new AbortController();
    active.current = controller;
    pending.current = true;
    setError('');
    setGenerating(true);
    try {
      const value = await onPreview(selection.file, controller.signal);
      if (!controller.signal.aborted) setReport(value);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error
            ? e.message
            : '분석에 실패했어요. 다시 시도해 주세요.',
        );
    } finally {
      if (active.current === controller) {
        pending.current = false;
        active.current = null;
        setGenerating(false);
      }
    }
  }
  const [drag, setDrag] = useState(false);
  async function choose(files: FileList | null) {
    if (!files?.length || pending.current) return;
    const request = ++sequence.current;
    setSelection(undefined);
    setError('');
    try {
      const file = files[0];
      if (files.length !== 1)
        throw new Error('한 번에 파일 한 개를 선택해 주세요.');
      if (!file.size || file.size > documentFileLimit)
        throw new Error('비어 있지 않은 256KB 이하 파일을 선택해 주세요.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (request !== sequence.current) return;
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const input = {
        filename: file.name,
        content_base64: btoa(binary),
        title: file.name.replace(/\.[^.]+$/u, '').slice(0, 120),
      };
      const { text } = extractDocumentFile(input);
      setSelection({ file: input, text });
    } catch (e) {
      if (request === sequence.current)
        setError(e instanceof Error ? e.message : '파일을 읽지 못했어요.');
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={!busy}
        className={
          'grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl ' +
          (report ? 'sm:max-w-4xl' : 'sm:max-w-lg')
        }
      >
        <DialogHeader>
          <DialogTitle>{report ? 'AI 보고서 초안' : '문서 업로드'}</DialogTitle>
          <DialogDescription>
            {report
              ? '원문과 대조해 내용을 수정하세요. 출처 파일명과 인용문도 함께 저장됩니다.'
              : '원본 파일은 보관하지 않아요. 저장한 문서는 같은 부서에서 볼 수 있어요.'}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 min-w-0 flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !selection ||
              pending.current ||
              (report && !uploadReportSchema.safeParse(report).success)
            )
              return;
            pending.current = true;
            setBusy(true);
            setError('');
            try {
              if (report) await onSaveDraft(selection.file, report);
              else await onImport(selection.file, selection.text);
            } catch (e) {
              setError(
                e instanceof Error
                  ? e.message
                  : '업로드에 실패했어요. 다시 시도해 주세요.',
              );
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="grid min-h-0 min-w-0 grid-cols-1 gap-4 overflow-y-auto overscroll-contain p-1">
            {!report && (
              <>
                <input
                  hidden
                  type="file"
                  ref={picker}
                  accept=".txt,.md,.markdown"
                  onChange={(e) => {
                    void choose(e.currentTarget.files);
                    e.currentTarget.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={busy || generating}
                  onClick={() => picker.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    void choose(e.dataTransfer.files);
                  }}
                  data-drag={drag}
                  className="flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 p-5 text-foreground transition-colors hover:bg-muted data-[drag=true]:border-primary data-[drag=true]:bg-primary/5"
                >
                  {selection ? (
                    <FileText size={22} className="text-primary" />
                  ) : (
                    <CloudUpload size={24} className="text-primary" />
                  )}
                  <span className="max-w-full truncate text-sm font-semibold">
                    {selection?.file.filename ??
                      '파일을 놓거나 클릭해서 선택하세요'}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {selection
                      ? '다른 파일 선택'
                      : 'TXT · Markdown · UTF-8 · 최대 256KB, 2,000줄'}
                  </span>
                </button>
              </>
            )}
            {selection && (
              <>
                <label className="grid gap-2 text-sm font-medium">
                  {report ? '보고서 제목' : '문서 제목'}
                  <Input
                    value={selection.file.title}
                    required
                    maxLength={120}
                    disabled={busy || generating}
                    onChange={(e) =>
                      setSelection({
                        ...selection,
                        file: { ...selection.file, title: e.target.value },
                      })
                    }
                  />
                </label>
                <div
                  className={
                    report
                      ? 'grid min-w-0 items-start gap-5 md:grid-cols-2'
                      : 'min-w-0'
                  }
                >
                  <div className="grid min-w-0 gap-2 md:sticky md:top-0">
                    {report && (
                      <span className="truncate text-sm font-semibold">
                        {selection.file.filename}
                      </span>
                    )}
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>원문 미리보기</span>
                      <span>
                        {selection.text.length.toLocaleString('ko-KR')}자
                      </span>
                    </div>
                    <div
                      className={
                        (report ? 'max-h-40 md:max-h-[48dvh]' : 'max-h-40') +
                        ' overflow-auto rounded-lg bg-muted/50 p-3 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]'
                      }
                    >
                      {selection.text}
                    </div>
                    {report && (
                      <span className="text-xs leading-5 text-muted-foreground">
                        AI가 작성한 내용에는 오류가 있을 수 있어요. 수치와
                        일정을 확인해 주세요.
                      </span>
                    )}
                  </div>
                  {report && (
                    <UploadReportEditor
                      report={report}
                      onChange={(value) => {
                        setDirty(true);
                        setReport(value);
                      }}
                      disabled={busy}
                    />
                  )}
                </div>
                {!report && onPreview && (
                  <div className="rounded-xl bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
                    {selection.text.length > uploadReportLimit
                      ? 'AI 보고서는 6,000자까지 지원해요. 파일을 나누거나 원문을 그대로 저장하세요.'
                      : 'AI 보고서 생성을 누르면 사내 Qwen에 원문을 보내 요약과 근거를 추출합니다. 개인정보나 비밀 정보가 없는지 확인해 주세요.'}
                  </div>
                )}
              </>
            )}
          </div>
          {report && !uploadReportSchema.safeParse(report).success && (
            <span role="alert" className="text-xs text-destructive">
              요약과 주요 내용을 모두 채우고 꺾쇠나 제어 문자를 제거해 주세요.
            </span>
          )}
          {error && (
            <div role="alert" className="text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {generating && (
              <span
                role="status"
                className="mr-auto flex items-center gap-2 text-xs"
              >
                <LoaderCircle className="animate-spin" size={16} /> 원문 분석
                중…
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={report ? () => discard() : close}
            >
              {report ? '원문으로' : '취소'}
            </Button>
            {!report && !generating && onPreview && selection && (
              <Button
                type="button"
                variant="outline"
                disabled={
                  busy ||
                  !selection.file.title.trim() ||
                  selection.text.length > uploadReportLimit
                }
                onClick={() => void preview()}
              >
                <Sparkles size={15} />
                AI 보고서 생성
              </Button>
            )}
            {!generating && (
              <Button
                type="submit"
                disabled={
                  busy ||
                  !selection?.file.title.trim() ||
                  (!!report && !uploadReportSchema.safeParse(report).success)
                }
              >
                {busy ? '저장 중…' : report ? '초안 저장' : '문서로 저장'}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
