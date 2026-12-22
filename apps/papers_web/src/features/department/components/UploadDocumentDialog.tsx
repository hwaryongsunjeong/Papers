'use client';
import { useRef, useState } from 'react';
import { FileText, CloudUpload } from 'lucide-react';
import {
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
}: {
  onClose: () => void;
  onImport: (file: ImportDocumentRequest, text: string) => Promise<void>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const pending = useRef(false);
  const [selection, setSelection] = useState<Selection>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
        if (!open && !pending.current) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>문서 업로드</DialogTitle>
          <DialogDescription>
            파일에서 텍스트를 추출해 부서의 일반 문서로 저장합니다. 원본 파일은
            보관하지 않아요.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid min-w-0 grid-cols-1 gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!selection || pending.current) return;
            pending.current = true;
            setBusy(true);
            setError('');
            try {
              await onImport(selection.file, selection.text);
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
            disabled={busy}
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
              {selection?.file.filename ?? '파일을 놓거나 클릭해서 선택하세요'}
            </span>
            <span className="text-xs text-muted-foreground">
              {selection
                ? '다른 파일 선택'
                : 'TXT · Markdown · UTF-8 · 최대 256KB, 2,000줄'}
            </span>
          </button>
          {selection && (
            <>
              <label className="grid gap-2 text-sm font-medium">
                문서 제목
                <Input
                  value={selection.file.title}
                  required
                  maxLength={120}
                  disabled={busy}
                  onChange={(e) =>
                    setSelection({
                      ...selection,
                      file: { ...selection.file, title: e.target.value },
                    })
                  }
                />
              </label>
              <div className="grid min-w-0 gap-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>원문 미리보기</span>
                  <span>{selection.text.length.toLocaleString('ko-KR')}자</span>
                </div>
                <div className="max-h-40 overflow-auto rounded-lg bg-muted/50 p-3 text-sm leading-6 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {selection.text.slice(0, 3000)}
                  {selection.text.length > 3000 ? '…' : ''}
                </div>
              </div>
            </>
          )}
          {error && (
            <div role="alert" className="text-sm text-destructive">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onClose}
            >
              취소
            </Button>
            <Button
              type="submit"
              disabled={busy || !selection?.file.title.trim()}
            >
              {busy ? '저장 중…' : '문서로 저장'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
